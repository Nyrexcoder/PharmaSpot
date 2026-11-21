import asyncio
import base64
import json
import os
import sys
from pathlib import Path
from uuid import uuid4

MAX_IMAGE_BYTES = 15 * 1024 * 1024


async def scan_image(data_url, local_dir, mode="handwritten"):
    prefix, separator, encoded = data_url.partition(",")
    if not separator or prefix not in {"data:image/png;base64", "data:image/jpeg;base64", "data:image/webp;base64", "data:image/bmp;base64"}:
        raise ValueError("PNG, JPG, WEBP ya BMP photo choose karein.")
    if len(encoded) > MAX_IMAGE_BYTES * 4 // 3 + 4:
        raise ValueError("Photo 15 MB se chhoti honi chahiye.")
    try:
        image = base64.b64decode(encoded, validate=True)
    except ValueError as exc:
        raise ValueError("Photo read nahi hui. File dobara choose karein.") from exc
    if not image or len(image) > MAX_IMAGE_BYTES:
        raise ValueError("Photo empty hai ya 15 MB se badi hai.")
    image_path = local_dir / f"scan-{uuid4().hex}.img"
    image_path.write_bytes(image)
    process = None
    try:
        if mode == "handwritten":
            command = [sys.executable, str(Path(__file__).with_name("local_ocr.py")),
                       str(image_path.resolve()), str((local_dir / "models").resolve())]
            timeout = 180
        elif mode == "printed":
            powershell = Path(os.environ.get("SystemRoot", "C:/Windows")) / "System32/WindowsPowerShell/v1.0/powershell.exe"
            command = [str(powershell), "-NoProfile", "-NonInteractive", "-File",
                       str(Path(__file__).with_suffix(".ps1")), "-ImagePath", str(image_path.resolve())]
            timeout = 60
        else:
            raise ValueError("Scan mode select karein.")
        process = await asyncio.create_subprocess_exec(
            *command,
            stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE,
            creationflags=0x08000000,
        )
        try:
            output, error = await asyncio.wait_for(process.communicate(), timeout=timeout)
        except asyncio.TimeoutError as exc:
            process.kill()
            await process.communicate()
            raise ValueError("Scan timeout. Pehli baar model download ke liye internet check karein, phir dobara scan karein.") from exc
        try:
            result = json.loads(output.decode("utf-8-sig"))
        except (UnicodeError, ValueError) as exc:
            raise ValueError("Scanner start nahi hua. Start-CRM-Bot.cmd dobara chala kar setup complete karein.") from exc
        if process.returncode or result.get("error"):
            raise ValueError(result.get("error") or "Photo scan nahi hui.")
        return result
    finally:
        if process and process.returncode is None:
            process.kill()
            await process.communicate()
        image_path.unlink(missing_ok=True)
