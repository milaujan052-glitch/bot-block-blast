"""Build the portable Windows archive from the pinned Electron distribution."""
import argparse
import hashlib
from pathlib import Path
import shutil
import tempfile
import urllib.request
from zipfile import ZipFile, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]
VERSION = '42.11.18'
ARCHIVE = f'electron-v{VERSION}-win32-x64.zip'
URL = f'https://github.com/electron/electron/releases/download/v{VERSION}/{ARCHIVE}'
SHA256 = '95db2e9cdbe61d292f28ba42e863518b605115a79e6aebb3c21d5a99b28f35ba'


def build(archive, output):
    with archive.open('rb') as binary:
        if hashlib.file_digest(binary, 'sha256').hexdigest() != SHA256:
            raise ValueError('Empreinte Electron incorrecte')
    with ZipFile(archive) as source, ZipFile(output, 'w', ZIP_DEFLATED) as target:
        for name in source.namelist():
            if name.endswith('/') or name == 'resources/default_app.asar':
                continue
            destination = 'BlocPilot.exe' if name == 'electron.exe' else name
            with source.open(name) as src, target.open('BlocPilot/' + destination, 'w') as dst:
                shutil.copyfileobj(src, dst, 1024 * 1024)
        scripts = ['rules', 'model', 'profile', 'strategy', 'worker', 'vision', 'capture']
        files = ['image.png','travel-example.png','third-example.png'] + [f'src/{name}.js' for name in scripts]
        files += ['desktop/' + name for name in [
            'main.cjs', 'preload.cjs', 'panel.html', 'panel.js', 'panel.css', 'search.js',
            'automation.js', 'memory.cjs', 'drag.cjs', 'windows.cjs', 'vendor/koffi.node',
            'vendor/KOFFI-LICENSE.txt', 'vendor/README.md'
        ]]
        for name in files:
            target.write(ROOT / name, 'BlocPilot/resources/app/' + name)
        target.writestr('BlocPilot/resources/app/package.json',
                        (ROOT / 'desktop/package.json').read_text().replace(
                            '"main.cjs"', '"desktop/main.cjs"'))
    with ZipFile(output) as result:
        if result.testzip():
            raise ValueError('Archive illisible')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--electron', type=Path)
    parser.add_argument('--out', type=Path, default=Path('BlocPilot-Windows.zip'))
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as work:
        archive = args.electron or Path(work) / ARCHIVE
        if not args.electron:
            urllib.request.urlretrieve(URL, archive)
        build(archive, args.out)
