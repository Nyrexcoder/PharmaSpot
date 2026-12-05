"""Create a self-contained Dokploy source ZIP without local data or secrets."""
from pathlib import Path
import argparse
import hashlib
import re
import zipfile

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument('--output', type=Path, required=True)
parser.add_argument('--installer', type=Path)
args = parser.parse_args()
files = []
for folder in ['app', 'bootstrap', 'config', 'database', 'docker', 'private-tools', 'public', 'resources', 'routes']:
    for source in (root / folder).rglob('*'):
        if not source.is_file():
            continue
        relative = source.relative_to(root)
        if source.is_symlink() or '__pycache__' in relative.parts or relative.parts[:2] in [('bootstrap', 'cache'), ('public', 'storage')]:
            continue
        if source.suffix == '.pem' and str(relative).replace('\\', '/') != 'docker/licence-public.pem':
            raise RuntimeError('Unexpected PEM in release source')
        if source.suffix in ['.sqlite', '.log', '.pyc'] or source.name == 'hot':
            continue
        if re.search(rb'(?m)^-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----\r?$', source.read_bytes()):
            raise RuntimeError('Private key detected; packaging aborted')
        files.append((source, relative.as_posix()))
for name in ['artisan', 'composer.json', 'composer.lock', 'Dockerfile', '.dockerignore', '.gitignore', '.gitattributes', '.editorconfig', '.env.dokploy.example', 'docker-compose.yml', 'README-DOKPLOY.md', 'SETUP.md']:
    files.append((root / name, name))
args.output.parent.mkdir(parents=True, exist_ok=True)
with zipfile.ZipFile(args.output, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=6) as archive:
    for source, relative in files:
        archive.write(source, relative)
    if args.installer:
        installer = args.installer.resolve(strict=True)
        if installer.suffix.lower() != '.exe' or installer.read_bytes()[:2] != b'MZ':
            raise RuntimeError('A valid Windows installer is required')
        archive.write(installer, 'deploy-assets/' + installer.name, compress_type=zipfile.ZIP_STORED)
        digest = hashlib.file_digest(installer.open('rb'), 'sha256').hexdigest()
        archive.writestr('deploy-assets/' + installer.name + '.sha256', digest + '  ' + installer.name + '\n')
with zipfile.ZipFile(args.output) as archive:
    assert archive.testzip() is None
    names = archive.namelist()
    assert 'Dockerfile' in names and 'docker-compose.yml' in names
    assert not any(n.startswith(('storage/', 'vendor/', 'tests/')) or n in ['.env', '.env.dokploy'] for n in names)
digest = hashlib.file_digest(args.output.open('rb'), 'sha256').hexdigest()
args.output.with_suffix(args.output.suffix + '.sha256').write_text(digest + '  ' + args.output.name + '\n', encoding='ascii')
print(f'{args.output.name}: {args.output.stat().st_size:,} bytes; {len(names)} files; archive verified; local data/private keys excluded.')
