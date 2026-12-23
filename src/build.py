"""Builds ../index.html (one self-contained file). Pass the two source PNGs to re-cut the wing art."""
import base64, io, pathlib, sys
here = pathlib.Path(__file__).parent
BOX = {'green': (915, 40, 1665, 515), 'purple': (1016, 0, 1774, 530)}
if len(sys.argv) == 3:
    from PIL import Image
    for name, src in zip(('green', 'purple'), sys.argv[1:]):
        im = Image.open(src).convert('RGBA').crop(BOX[name])
        import numpy as np
        from scipy import ndimage  # drop stray scraps of shoulder left in the crop
        a = np.array(im); lab, n = ndimage.label(a[..., 3] > 100)
        keep = ndimage.binary_dilation(lab == 1 + np.argmax(ndimage.sum(lab > 0, lab, range(1, n + 1))), iterations=2)
        a[..., 3] = np.where(keep, a[..., 3], 0); im = Image.fromarray(a)
        im.resize((768, round(768 * im.height / im.width)), Image.LANCZOS).save(here / f'wing-{name}.webp', quality=82)
uri = lambda n: 'data:image/webp;base64,' + base64.b64encode((here / f'wing-{n}.webp').read_bytes()).decode()
html = (here / 'index.src.html').read_text()
for k, v in {'/*THREE*/': (here / 'three.min.js').read_text(), '/*PURPLE*/': uri('purple'), '/*GREEN*/': uri('green'), '/*APP*/': (here / 'app.js').read_text()}.items():
    html = html.replace(k, v, 1)
(here.parent / 'index.html').write_text(html)
print('index.html', len(html) // 1024, 'KB')
