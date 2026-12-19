from zipfile import ZipFile, ZipInfo
from pathlib import Path
root = Path(__file__).parent
with ZipFile(root / 'infra' / 'guard.zip', 'w') as archive:
    archive.writestr(ZipInfo('guard.py'), (root / 'guard.py').read_bytes())
