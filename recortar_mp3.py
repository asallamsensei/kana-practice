#!/usr/bin/env python3
"""Recorta exclusivamente los silencios exteriores de MP3 (Linux, Python 3).

Por defecto SIMULA. --aplicar respalda TODOS los MP3 en viejos/ antes de
reemplazar los seleccionados. Nunca sobrescribe una copia de seguridad.
No requiere paquetes de Python adicionales; necesita ffmpeg y ffprobe.
"""

import argparse
import array
import csv
import fcntl
import hashlib
import json
import math
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
from collections import Counter
from datetime import datetime
from dataclasses import dataclass


ENV = dict(os.environ, LC_ALL="C")
TIMEOUT = 120
SILENCE_RE = re.compile(r"\bsilence_(start|end):\s*([-+]?\d+(?:\.\d*)?(?:[eE][-+]?\d+)?)")
FIELDS = ["archivo", "estado", "duracion_original_s", "quitar_inicio_s",
          "quitar_final_s", "duracion_resultante_s", "detalle"]


class AudioError(Exception):
    pass


@dataclass
class Audio:
    rate: int
    channels: int
    frames: int
    samples: array.array
    silences: list

    @property
    def duration(self):
        return self.frames / self.rate


@dataclass
class Result:
    status: str
    original: object = None
    left: int = 0
    right: int = 0
    rate: int = 1
    actual: object = None
    detail: str = ""

    @property
    def left_s(self):
        return self.left / self.rate

    @property
    def right_s(self):
        return self.right / self.rate

    def row(self, path):
        def fmt(value):
            return "" if value is None else f"{value:.6f}"
        return dict(archivo=path.name, estado=self.status,
                    duracion_original_s=fmt(self.original),
                    quitar_inicio_s=fmt(self.left_s),
                    quitar_final_s=fmt(self.right_s),
                    duracion_resultante_s=fmt(self.actual), detalle=self.detail)


def run(cmd):
    try:
        proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                              env=ENV, timeout=TIMEOUT, check=False)
    except subprocess.TimeoutExpired as exc:
        raise AudioError("FFmpeg/FFprobe excedió el tiempo límite") from exc
    err = proc.stderr.decode("utf-8", errors="replace")
    if proc.returncode:
        lines = [line.strip() for line in err.splitlines() if line.strip()]
        raise AudioError(" | ".join(lines[-5:])[:700] or
                         f"Proceso falló: código {proc.returncode}")
    return proc.stdout, err


def probe(path):
    if path.stat().st_size == 0:
        raise AudioError("Archivo vacío (0 bytes)")
    raw, err = run(["ffprobe", "-v", "error", "-show_entries",
                    "stream=codec_name,codec_type,sample_rate,channels", "-of", "json",
                    "-i", str(path)])
    if err.strip():
        raise AudioError("FFprobe: " + err.strip()[:500])
    try:
        streams = json.loads(raw)["streams"]
        audio = [s for s in streams if s.get("codec_type") == "audio"]
        if len(audio) != 1 or audio[0].get("codec_name") != "mp3":
            raise AudioError("Se esperaba un archivo con una sola pista MP3")
        rate = int(audio[0]["sample_rate"])
        channels = int(audio[0]["channels"])
        if rate <= 0 or channels not in (1, 2):
            raise AudioError("Frecuencia o número de canales no válido")
        return rate, channels
    except (KeyError, TypeError, ValueError) as exc:
        raise AudioError("No se pudo leer la información del MP3") from exc


def parse_silences(log, duration, rate):
    # asetpts hace que los tiempos empiecen en cero; duración obtenida del PCM.
    tol = max(0.002, 2 / rate)
    start = None
    previous_end = 0.0
    intervals = []
    for match in SILENCE_RE.finditer(log):
        kind, number = match.groups()
        val = float(number)
        if not math.isfinite(val) or val < -tol or val > duration + tol:
            raise AudioError("FFmpeg informó límites de silencio incoherentes")
        val = min(duration, max(0.0, val))
        if kind == "start":
            if start is not None or val < previous_end - tol:
                raise AudioError("Eventos de silencio inconsistentes")
            start = val
        else:
            if start is None or val < start - tol:
                raise AudioError("Final de silencio sin inicio coherente")
            intervals.append((start, max(start, val)))
            previous_end = val
            start = None
    if start is not None:
        # Algunas versiones no emiten silence_end al cerrar el filtro.
        intervals.append((start, duration))
    return intervals


def decode(path, args=None):
    rate, channels = probe(path)
    cmd = ["ffmpeg", "-nostdin", "-hide_banner", "-nostats", "-loglevel",
           "info" if args else "error", "-xerror", "-err_detect", "explode",
           "-i", str(path), "-map", "0:a:0", "-vn", "-sn", "-dn"]
    if args:
        cmd += ["-af", f"asetpts=N/SR/TB,silencedetect=n={args.umbral:g}dB:d={args.minimo_ms / 1000:.9f}"]
    cmd += ["-c:a", "pcm_f32le", "-f", "f32le", "pipe:1"]
    raw, log = run(cmd)
    if not args and log.strip():
        raise AudioError("Error al decodificar: " + log.strip()[:500])
    if not raw or len(raw) % (4 * channels):
        raise AudioError("No hay muestras PCM válidas")
    samples = array.array("f")
    samples.frombytes(raw)
    if sys.byteorder != "little":
        samples.byteswap()
    frames = len(samples) // channels
    silences = parse_silences(log, frames / rate, rate) if args else []
    return Audio(rate, channels, frames, samples, silences)


def db_to_amplitude(db):
    return 10 ** (db / 20)


def edges(audio, threshold):
    # Se considera sonido si CUALQUIER canal supera el umbral. Sin mezclar estéreo.
    data = audio.samples
    first = next((i for i, v in enumerate(data) if abs(v) >= threshold), None)
    if first is None:
        return None
    last = next(i for i in range(len(data) - 1, -1, -1)
                if abs(data[i]) >= threshold)
    return first // audio.channels, last // audio.channels + 1


def plan(audio, args):
    rate, frames, duration = audio.rate, audio.frames, audio.duration

    def result(status, left=0, right=0, detail=""):
        return Result(status, duration, left, right, rate,
                      (frames - left - right) / rate, detail)

    if any(not math.isfinite(v) for v in audio.samples):
        return result("DUDOSO", detail="Muestras PCM no finitas")
    main = edges(audio, db_to_amplitude(args.umbral))
    if main is None:
        return result("DUDOSO", detail="Todo el audio está bajo el umbral; no se detecta voz")
    first, last = main
    peak = max(abs(v) for v in audio.samples)
    if (last - first) / rate < 0.040 or peak < db_to_amplitude(args.umbral + 10):
        return result("DUDOSO", detail="Actividad demasiado breve o débil para confirmar voz")

    # Elegir solo los intervalos de silencio que tocan el inicio o el final.
    tol = max(0.002, 2 / rate)
    leading = next((b for a, b in audio.silences if a <= tol), 0.0)
    trailing = next((a for a, b in reversed(audio.silences)
                     if b >= duration - tol), duration)
    has_leading = leading > 0
    has_trailing = trailing < duration
    if not has_leading and not has_trailing:
        return result("SIN_RECORTE", detail="Sin silencio exterior que alcance el mínimo")

    # Comparar tiempos de FFmpeg con muestras reales antes de confiar en los bordes.
    if ((has_leading and abs(leading - first / rate) > tol) or
            (has_trailing and abs(trailing - last / rate) > tol)):
        return result("DUDOSO", detail="Límites de FFmpeg y PCM no coinciden")

    # Umbral adicional más sensible: protege sonidos débiles. Si ambos métodos
    # discrepan en más de la tolerancia, se conserva TODO el archivo.
    guard = edges(audio, db_to_amplitude(args.umbral - args.proteccion_db))
    if guard is None:
        return result("DUDOSO", detail="No se pudo confirmar el límite sensible")
    soft_first, soft_last = guard
    pad_left = math.ceil(args.antes_ms * rate / 1000)
    pad_right = math.ceil(args.despues_ms * rate / 1000)
    intended_left = max(0, first - pad_left) if has_leading else 0
    intended_right = max(0, frames - last - pad_right) if has_trailing else 0
    diff_limit = args.discrepancia_ms * rate / 1000
    if ((intended_left and first - soft_first > diff_limit) or
            (intended_right and soft_last - last > diff_limit)):
        return result("DUDOSO", detail="Sonido débil o ruido cerca de los bordes: discrepancia entre umbrales")

    left = max(0, min(first, soft_first) - pad_left) if has_leading else 0
    right = max(0, frames - max(last, soft_last) - pad_right) if has_trailing else 0
    if left + right == 0:
        return result("SIN_RECORTE", detail="Los márgenes de seguridad ya cubren el silencio")
    if frames - left - right < math.ceil(0.040 * rate):
        return result("DUDOSO", detail="El audio resultante sería demasiado corto")
    return result("RECORTARIA", left, right,
                  "Solo bordes; pausas internas intactas; doble umbral verificado")


def digest(path):
    sha = hashlib.sha256()
    with path.open("rb") as file:
        for block in iter(lambda: file.read(1024 * 1024), b""):
            sha.update(block)
    return sha.hexdigest()


def same_backup(path, backup):
    if backup.is_symlink() or not backup.is_file():
        return False
    return digest(path) == digest(backup)


def backup_all(paths, folder):
    if folder.is_symlink() or (folder.exists() and not folder.is_dir()):
        raise OSError("viejos debe ser una carpeta real, no un enlace ni un archivo")
    folder.mkdir(exist_ok=True)
    states = {}
    for path in paths:
        if path.is_symlink() or not path.is_file():
            states[path] = "NO_REGULAR"
            continue
        dest = folder / path.name
        if dest.exists() or dest.is_symlink():
            states[path] = "EXISTENTE" if same_backup(path, dest) else "CONFLICTO"
            continue
        created = False
        try:
            # xb impide pisar copias existentes, incluso si aparecen concurrentemente.
            with path.open("rb") as src, dest.open("xb") as dst:
                created = True
                shutil.copyfileobj(src, dst)
                dst.flush()
                os.fsync(dst.fileno())
            shutil.copystat(path, dest)
            if not same_backup(path, dest):
                raise OSError(f"La copia no coincide: {path.name}")
        except BaseException:
            if created:
                dest.unlink(missing_ok=True)
            raise
        states[path] = "NUEVA"
    return states


def encode_replace(path, backup, audio, result):
    # Se analiza y recodifica el respaldo verificado, no un original cambiante.
    fd, temp = tempfile.mkstemp(prefix=".recorte-", suffix=".tmp", dir=path.parent)
    os.close(fd)
    temp = Path(temp)
    try:
        cmd = ["ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "error",
               "-xerror", "-err_detect", "explode", "-y", "-i", str(backup),
               "-map", "0:a:0", "-map", "0:v?", "-map_metadata", "0",
               "-af", f"atrim=start_sample={result.left}:end_sample={audio.frames - result.right},asetpts=PTS-STARTPTS",
               "-c:a", "libmp3lame", "-q:a", "0", "-ar", str(audio.rate),
               "-ac", str(audio.channels), "-c:v", "copy", "-write_xing", "1",
               "-f", "mp3", str(temp)]
        _, err = run(cmd)
        if err.strip():
            raise AudioError("Error de recodificación: " + err.strip()[:500])
        check = decode(temp)
        expected = audio.frames - result.left - result.right
        # La duración obtenida se informa, pero no es criterio de rechazo.
        # MP3 puede añadir relleno o ajustar la duración al codificar.
        expected_s = expected / audio.rate
        delta_ms = 1000 * (check.duration - expected_s)
        result.detail += (f"; duración prevista {expected_s:.6f} s; "
                          f"duración decodificada {check.duration:.6f} s; "
                          f"diferencia {delta_ms:+.3f} ms (informativa)")
        if check.rate != audio.rate or check.channels != audio.channels:
            result.detail += (f"; cambio de formato: {audio.rate} Hz/{audio.channels} canales "
                              f"a {check.rate} Hz/{check.channels} canales (informativo)")
        if not all(math.isfinite(v) for v in check.samples) or not any(check.samples):
            raise AudioError("El MP3 generado está vacío o contiene muestras no válidas")
        if path.is_symlink() or not path.is_file() or not same_backup(path, backup):
            raise AudioError("El archivo original cambió durante el procesamiento")
        shutil.copystat(path, temp)
        with temp.open("rb") as file:
            os.fsync(file.fileno())
        os.replace(temp, path)  # Sustitución atómica: nunca escribe sobre el MP3 abierto.
        result.status = "RECORTADO"
        result.actual = check.duration
        return result
    finally:
        temp.unlink(missing_ok=True)


def process(path, backup_dir, args, backup_state):
    if path.is_symlink() or not path.is_file() or backup_state == "NO_REGULAR":
        return Result("OMITIDO", detail="No es un archivo regular o es un enlace simbólico")
    backup = backup_dir / path.name
    try:
        if backup_state == "CONFLICTO" or ((backup.exists() or backup.is_symlink())
                                           and not same_backup(path, backup)):
            return Result("OMITIDO", detail="El MP3 difiere de viejos: ya procesado o conflicto; no se toca")
        source = backup if args.aplicar else path
        audio = decode(source, args)
        result = plan(audio, args)
        if args.aplicar and result.status == "RECORTARIA":
            try:
                return encode_replace(path, backup, audio, result)
            except (AudioError, OSError, ValueError) as exc:
                return Result("ERROR", audio.duration, actual=audio.duration,
                              detail="No se reemplazó el original: " + str(exc))
        return result
    except (AudioError, OSError, ValueError, OverflowError) as exc:
        return Result("ERROR", detail=str(exc))


def finite_float(value):
    try:
        val = float(value)
    except ValueError as exc:
        raise argparse.ArgumentTypeError("Debe ser un número") from exc
    if not math.isfinite(val):
        raise argparse.ArgumentTypeError("Debe ser un número finito")
    return val


def arguments():
    p = argparse.ArgumentParser(description=__doc__,
                                formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("carpeta", type=Path, help="Carpeta con los MP3 (no incluye subcarpetas)")
    mode = p.add_mutually_exclusive_group()
    mode.add_argument("--simular", action="store_true", help="Solo analiza (modo por defecto)")
    mode.add_argument("--aplicar", action="store_true", help="Respalda y sustituye los MP3 recortados")
    p.add_argument("--limite", type=int, help="Procesa solo los primeros N en orden alfabético")
    p.add_argument("--umbral", type=finite_float, default=-55, help="Umbral en dBFS (por defecto -55)")
    p.add_argument("--minimo-ms", type=finite_float, default=60, help="Silencio mínimo en ms (60)")
    p.add_argument("--antes-ms", type=finite_float, default=40, help="Margen inicial en ms (40)")
    p.add_argument("--despues-ms", type=finite_float, default=45, help="Margen final en ms (45)")
    p.add_argument("--proteccion-db", type=finite_float, default=10,
                   help="Cuántos dB más sensible es el segundo umbral (10)")
    p.add_argument("--discrepancia-ms", type=finite_float, default=60,
                   help="Discrepancia máxima entre umbrales; si se supera, omite (60 ms)")
    a = p.parse_args()
    if a.limite is not None and a.limite <= 0:
        p.error("--limite debe ser positivo")
    if not -100 <= a.umbral <= -10:
        p.error("--umbral debe estar entre -100 y -10 dBFS")
    if a.minimo_ms <= 0 or min(a.antes_ms, a.despues_ms, a.discrepancia_ms) < 0:
        p.error("Los márgenes y la discrepancia deben ser >= 0; el mínimo debe ser > 0")
    if not 0 < a.proteccion_db <= 40:
        p.error("--proteccion-db debe estar entre 0 (excluido) y 40")
    return a


def summary(paths, selected, counts, seconds, backup_counts, args):
    cut_count = counts["RECORTADO"] if args.aplicar else counts["RECORTARIA"]
    lines = ["", "RESUMEN", f"MP3 encontrados: {len(paths)}", f"MP3 seleccionados: {len(selected)}",
             f"{'Recortados' if args.aplicar else 'Se recortarían'}: {cut_count}",
             f"Sin recorte necesario: {counts['SIN_RECORTE']}",
             f"Detección dudosa: {counts['DUDOSO']}", f"Errores: {counts['ERROR']}",
             f"Omitidos (conflicto, ya procesados o enlaces): {counts['OMITIDO']}",
             f"Sin seleccionar: {len(paths) - len(selected)}",
             f"Silencio {'eliminado' if args.aplicar else 'que se eliminaría'}: {seconds:.3f} s"]
    if args.aplicar:
        lines.extend([f"Copias nuevas en viejos: {backup_counts['NUEVA']}",
                      f"Copias existentes idénticas: {backup_counts['EXISTENTE']}",
                      f"Copias en conflicto o MP3 ya modificados: {backup_counts['CONFLICTO']}",
                      f"Enlaces/archivos no regulares sin respaldo: {backup_counts['NO_REGULAR']}"])
    lines.extend([f"Ajustes: {args.umbral:g} dBFS; mínimo {args.minimo_ms:g} ms; "
                  f"márgenes {args.antes_ms:g}/{args.despues_ms:g} ms; protección "
                  f"{args.umbral - args.proteccion_db:g} dBFS; discrepancia {args.discrepancia_ms:g} ms"])
    return "\n".join(lines) + "\n"


def work(folder, args):
    paths = sorted((p for p in folder.iterdir()
                    if p.suffix.lower() == ".mp3" and (p.is_file() or p.is_symlink())),
                   key=lambda p: (p.name.casefold(), p.name))
    if not paths:
        print("No se encontraron MP3 en la carpeta indicada.")
        return 0
    selected = paths[:args.limite] if args.limite else paths
    backup_dir = folder / "viejos"
    if backup_dir.is_symlink() or (backup_dir.exists() and not backup_dir.is_dir()):
        raise OSError("viejos debe ser una carpeta real, no un enlace ni un archivo")
    states = {}
    report = None
    report_path = None
    summary_path = None
    if args.aplicar:
        # Toda la fase de respaldo termina ANTES de abrir el primer MP3 a recortar.
        states = backup_all(paths, backup_dir)
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S_%f")
        report_path = folder / f"reporte_recorte_{timestamp}.csv"
        summary_path = folder / f"resumen_recorte_{timestamp}.txt"
        report = report_path.open("x", encoding="utf-8-sig", newline="")
        print(f"Respaldo verificado: {backup_dir}")
    else:
        print("SIMULACIÓN: no se crearán ni modificarán archivos.")

    counts = Counter()
    seconds = 0.0
    try:
        writer = csv.DictWriter(report, fieldnames=FIELDS, delimiter=";") if report else None
        if writer:
            writer.writeheader()
            report.flush()
        for i, path in enumerate(selected, 1):
            r = process(path, backup_dir, args, states.get(path))
            counts[r.status] += 1
            if r.status in ("RECORTADO", "RECORTARIA"):
                seconds += r.left_s + r.right_s
            print(f"[{i}/{len(selected)}] {path.name!r}: {r.status} | "
                  f"inicio: {r.left_s:.3f} s | final: {r.right_s:.3f} s | {r.detail}", flush=True)
            if writer:
                writer.writerow(r.row(path))
                report.flush()
    finally:
        if report:
            report.close()
    text = summary(paths, selected, counts, seconds, Counter(states.values()), args)
    print(text, end="")
    if summary_path:
        with summary_path.open("x", encoding="utf-8") as out:
            out.write(text)
        print(f"CSV: {report_path}\nResumen: {summary_path}")
    # Código 3: lote completado con errores individuales protegidos y reporte cerrado.
    # Código 2: error fatal; 130: interrupción. Otros fallos inesperados conservan su código.
    return 3 if counts["ERROR"] else 0


def main():
    args = arguments()
    if not shutil.which("ffmpeg") or not shutil.which("ffprobe"):
        print("Falta FFmpeg/FFprobe. Instala: sudo apt install ffmpeg", file=sys.stderr)
        return 2
    try:
        folder = args.carpeta.expanduser().resolve(strict=True)
        if not folder.is_dir():
            raise OSError("La ruta no es una carpeta")
        # Bloqueo de directorio sin crear archivos: evita dos ejecuciones simultáneas.
        fd = os.open(folder, os.O_RDONLY | os.O_DIRECTORY)
        try:
            try:
                fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
            except BlockingIOError as exc:
                raise OSError("Ya hay otra ejecución en esta carpeta") from exc
            return work(folder, args)
        finally:
            os.close(fd)
    except KeyboardInterrupt:
        print("\nInterrumpido. Las copias de seguridad existentes se conservan.", file=sys.stderr)
        return 130
    except (OSError, AudioError) as exc:
        print(f"ERROR: {exc}. No se continuará con el lote.", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
