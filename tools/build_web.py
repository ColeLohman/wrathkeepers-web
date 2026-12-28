"""Build a self-contained HTML5 game archive with index.html at its root."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
out = root / 'dist' / 'Wrathkeepers-web.zip'
out.parent.mkdir(exist_ok=True)
files = ['index.html', 'style.css', 'campaign.js', 'game.js', 'renderer3d.bundle.js',
         'assets/packed.js', 'assets/textures/portraits.png', 'CREDITS.md',
         'assets/licenses/skeletons.txt', 'assets/licenses/dungeon.txt']
with ZipFile(out, 'w', compression=ZIP_DEFLATED, compresslevel=9) as archive:
    for item in files:
        archive.write(root / item, item)
    archive.write(root / 'vendor/three/LICENSE', 'assets/licenses/Three.js-LICENSE.txt')
with ZipFile(out) as archive:
    assert archive.testzip() is None
    assert 'index.html' in archive.namelist()
print(out, out.stat().st_size)
