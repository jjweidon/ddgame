"""2026 Recap 화면·공유 카드에 쓰는 글자만 담은 Pretendard를 만든다.

    pip install fonttools brotli
    python scripts/build-recap-fonts.py <원본 폴더>

원본 폴더에는 Pretendard 1.3.9의 PretendardVariable.ttf, Pretendard-Black.otf,
Pretendard-SemiBold.otf가 있어야 한다. 화면 문구를 바꾸면 다시 실행한다.
"""
import sys
from pathlib import Path

from fontTools import subset

ROOT = Path(__file__).resolve().parent.parent
SCREEN = [
    *(ROOT / 'src/components/recap/2026').rglob('*.ts*'),
    *(ROOT / 'src/utils/recap2026').glob('*.ts'),
    ROOT / 'src/utils/playerNames.ts',
    ROOT / 'src/utils/korean.ts',
]
CARD = [
    ROOT / 'src/app/api/sequence/recap/2026/card/route.tsx',
    ROOT / 'src/components/recap/2026/cardStats.ts',
    ROOT / 'src/components/recap/2026/format.ts',
    ROOT / 'src/utils/korean.ts',
    *(ROOT / 'src/utils/recap2026').glob('*.ts'),
    ROOT / 'src/utils/playerNames.ts',
]
ASCII = ''.join(map(chr, range(0x20, 0x7F)))
EXTRA = '·~−←→▲▼\u00a0월일오전후'


def build(source: Path, target: Path, files, flavor: str):
    text = ASCII + EXTRA + ''.join(path.read_text('utf-8') for path in files)
    options = subset.Options(flavor=flavor, layout_features=['kern', 'tnum', 'ccmp', 'locl'])
    font = subset.load_font(str(source), options)
    subsetter = subset.Subsetter(options)
    subsetter.populate(text=''.join(sorted(set(text) - set('\n\t'))))
    subsetter.subset(font)
    target.parent.mkdir(parents=True, exist_ok=True)
    subset.save_font(font, str(target), options)
    print(f'{target.relative_to(ROOT)}: {target.stat().st_size / 1024:.0f}KB')


def main():
    source = Path(sys.argv[1])
    fonts = ROOT / 'src/components/recap/2026/fonts'
    build(source / 'PretendardVariable.ttf', fonts / 'PretendardRecap.woff2', SCREEN, 'woff2')
    build(source / 'Pretendard-Black.otf', fonts / 'PretendardCard-Black.woff', CARD, 'woff')
    build(source / 'Pretendard-SemiBold.otf', fonts / 'PretendardCard-SemiBold.woff', CARD, 'woff')


if __name__ == '__main__':
    main()
