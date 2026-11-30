#!/usr/bin/env python3
"""Build the SVM explainer page (index.html) from ../svm_explained.md.

The page is static: index.html + styles.css + svm-core.js + figures.js,
ready to be served by GitHub Pages from this folder.
"""
import hashlib
import html
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent
MD = ROOT.parent / 'svm_explained.md'


# ---------- inline markdown ----------
def inline(s: str) -> str:
    maths = []

    def keep(m):
        maths.append(m.group(1))
        return f'\x00{len(maths) - 1}\x00'

    s = re.sub(r'\$([^$]+)\$', keep, s)
    s = html.escape(s, quote=False)
    s = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', s)
    return re.sub(r'\x00(\d+)\x00', lambda m: r'\(' + html.escape(maths[int(m.group(1))], quote=False) + r'\)', s)


def plain(s: str) -> str:
    """Heading text for the table of contents, with math turned into readable text."""
    s = re.sub(r'\$([^$]+)\$', lambda m: m.group(1).replace('\\', ''), s)
    return html.escape(s.replace('**', ''), quote=False)


def heading_id(text: str) -> str:
    m = re.match(r'^(\d+(?:\.\d+)*)\.', text)
    if m:
        return 'sec-' + m.group(1).replace('.', '-')
    return re.sub(r'[^a-z0-9]+', '-', text.lower()).strip('-')


# ---------- figures ----------
LEG = {
    'apple': '<span><span class="key key-apple"></span>Apple (y = \u22121)</span>',
    'orange': '<span><span class="key key-orange"></span>Orange (y = +1)</span>',
    'unknown': '<span><span class="key key-unknown"></span>New fruit, label unknown</span>',
    'predicted': '<span><span class="key key-predicted"></span>New fruit, predicted class</span>',
    'ring': '<span><span class="key key-ring"></span>Support vector</span>',
    'violator': '<span><span class="key key-violator"></span>Margin violation</span>',
    'feature': '<span><span class="key key-feature"></span>Feature vector</span>',
    'normal': '<span><span class="key key-normal"></span>Normal and projection</span>',
    'dist': '<span><span class="key key-dist"></span>Distance</span>',
    'good': '<span><span class="key key-good"></span>Delivery available</span>',
    'bad': '<span><span class="key key-bad"></span>Delivery unavailable</span>',
}


def legend(*keys):
    return '<div class="legend">' + ''.join(LEG[k] for k in keys) + '</div>'


FIG_BODY = {
    1: '<div class="plot" id="fig1"></div>' + legend('apple', 'orange', 'unknown'),
    2: '<div class="plot" id="fig2"></div>' + legend('apple', 'orange', 'predicted'),
    3: '<div class="plot plot-wide" id="fig3"></div>' + legend('feature', 'normal', 'dist'),
    4: '''<div class="interactive">
  <div class="plot" id="fig4"></div>
  <div class="panel">
    <div class="control">
      <label for="fig4-angle">Rotate <span class="hint">turns w</span></label>
      <output id="fig4-angle-out" for="fig4-angle"></output>
      <input type="range" id="fig4-angle" min="0" max="90" step="0.5" value="59">
    </div>
    <div class="control">
      <label for="fig4-shift">Shift <span class="hint">changes b</span></label>
      <output id="fig4-shift-out" for="fig4-shift"></output>
      <input type="range" id="fig4-shift" min="0.05" max="1.35" step="0.001" value="0.686">
    </div>
    <dl class="stats">
      <div><dt>Corridor width 2\u03C1</dt><dd id="fig4-width"></dd></div>
      <div><dt>Training accuracy</dt><dd id="fig4-acc"></dd></div>
    </dl>
    <p class="status" id="fig4-status" aria-live="polite"></p>
    <button class="btn primary" id="fig4-find" type="button">Find maximum margin</button>
  </div>
</div>''' + legend('apple', 'orange'),
    5: '<div class="plot" id="fig5"></div>' + legend('apple', 'orange', 'ring'),
    6: '<div class="plot" id="fig6"></div>' + legend('apple', 'orange', 'ring', 'violator'),
    7: '<div class="plot plot-wide" id="fig7"></div>',
    8: '''<div class="lift">
  <div class="lift-panel">
    <canvas id="fig8a" role="img" aria-label="Delivery points in the plane: available locations near the centre, unavailable ones in a ring around them"></canvas>
    <p class="panel-label">Original space. No straight line separates the classes.</p>
  </div>
  <div class="lift-panel">
    <canvas id="fig8b" role="img" aria-label="The same points lifted onto a paraboloid, separated by a horizontal plane"></canvas>
    <p class="panel-label">Lifted space with \\(x_3=x_1^2+x_2^2\\)</p>
  </div>
</div>
<div class="lift-bar">
  <button class="btn play" id="fig8-play" type="button" aria-pressed="false">Play</button>
  <input type="range" id="fig8-progress" min="0" max="1000" step="1" value="1000" aria-label="Animation position: drag to move through the transformation">
</div>
<p class="note lift-stage" id="fig8-stage" aria-live="polite"></p>''' + legend('good', 'bad'),
    9: '''<div class="interactive playground">
  <div class="plot-wrap">
    <div class="canvas-box">
      <canvas id="fig9" role="img" aria-label="Decision regions of the trained SVM over the selected dataset"></canvas>
      <div class="zoom" role="group" aria-label="Zoom">
        <button type="button" id="fig9-zoom-in" aria-label="Zoom in">+</button>
        <button type="button" id="fig9-zoom-out" aria-label="Zoom out">−</button>
        <button type="button" id="fig9-zoom-fit">Fit</button>
      </div>
    </div>
    <p class="note">Zoom with + and − or a pinch on the trackpad. When zoomed in, drag the plot to move around.</p>
    <div class="legend"><span id="fig9-leg-a"></span><span id="fig9-leg-b"></span><span><span class="key key-ring"></span>Support vector</span><span><span class="key key-wrong"></span>Misclassified</span></div>
    <p class="note" id="fig9-note" aria-live="polite"></p>
  </div>
  <div class="panel">
    <fieldset>
      <legend>Data</legend>
      <div class="seg">
        <button type="button" id="fig9-ds-fruit" data-fig9-ds="fruit">Overlapping fruit</button>
        <button type="button" id="fig9-ds-delivery" data-fig9-ds="delivery">Delivery zone</button>
      </div>
    </fieldset>
    <fieldset>
      <legend>Kernel</legend>
      <div class="seg">
        <button type="button" id="fig9-k-linear" data-fig9-kernel="linear">Linear</button>
        <button type="button" id="fig9-k-poly" data-fig9-kernel="poly">Polynomial</button>
        <button type="button" id="fig9-k-rbf" data-fig9-kernel="rbf">RBF</button>
      </div>
    </fieldset>
    <div class="control">
      <label for="fig9-c">Regularization \\(C\\)</label>
      <output id="fig9-c-out" for="fig9-c"></output>
      <input type="range" id="fig9-c" min="-2" max="3" step="0.05" value="0">
      <span class="scale"><span>0.01</span><span>1000</span></span>
    </div>
    <div class="control" id="fig9-degree-row" hidden>
      <label for="fig9-degree">Polynomial degree \\(m\\)</label>
      <select id="fig9-degree"><option value="2">2</option><option value="3">3</option></select>
    </div>
    <div class="control" id="fig9-gamma-row" hidden>
      <label for="fig9-gamma">RBF width \\(\\gamma\\)</label>
      <output id="fig9-gamma-out" for="fig9-gamma"></output>
      <input type="range" id="fig9-gamma" min="-2" max="2" step="0.05" value="0">
      <span class="scale"><span>0.01</span><span>100</span></span>
    </div>
    <dl class="stats">
      <div><dt>Training accuracy</dt><dd id="fig9-acc"></dd></div>
      <div><dt>Cross-validation accuracy</dt><dd id="fig9-cv"></dd><dd class="sub">5 folds of 300 training points</dd></div>
      <div><dt>Test accuracy</dt><dd id="fig9-test"></dd><dd class="sub" id="fig9-test-n"></dd></div>
      <div><dt>Support vectors</dt><dd id="fig9-nsv"></dd></div>
    </dl>
    <button class="btn" id="fig9-reset" type="button">Reset</button>
  </div>
</div>
<div class="tuning">
  <p class="tuning-title">Best settings for each kernel</p>
  <div class="table-scroll">
    <table>
      <thead><tr><th>Kernel</th><th>Settings</th><th>Cross-validation</th><th>Test</th><th><span class="visually-hidden">Apply</span></th></tr></thead>
      <tbody id="fig9-best"></tbody>
    </table>
  </div>
  <p class="note" id="fig9-split"></p>
  <p class="note">For each kernel, every setting was scored by 5-fold cross-validation: the training points are split into five parts, the model is trained on four of them and checked on the fifth, and the five scores are averaged. The best setting was then retrained on all training points and checked once on the test points, which the search never used.</p>
  <p class="note">Next to the sliders, cross-validation accuracy is the fair way to compare your own settings, and test accuracy shows how they do on unseen points. If you keep adjusting the settings until the test accuracy is highest, it stops being an independent estimate, because the test points have then been used to choose the settings.</p>
</div>''',
}

FIG_CAPTION = {
    1: 'Each fruit is a point in feature space. The gray point is a new fruit whose class we want to predict.',
    2: r'The line \(w^\top x+b=0\) splits the plane into two regions. The new fruit lands where \(f(x)>0\), so the model predicts an orange.',
    3: r'The two arrows along \(w\) measure the projection of \(x\), \(\|x\|\cos\theta\), and the position of the boundary, \(-b/\|w\|\). Their difference, the solid green segment, has the same length as the distance from \(x\) to the boundary, the dashed green segment.',
    4: 'Rotate and shift the boundary. Every valid line classifies all training points correctly, but the corridor width changes. Press the button to find the widest corridor.',
    5: r'After normalization, the corridor edges are the levels \(f(x)=\pm1\). Each edge lies \(1/\|w\|\) from the boundary, so the corridor is \(2/\|w\|\) wide.',
    6: r'A lies outside the corridor (\(\xi_i=0\)). B is classified correctly but lies inside the corridor (\(0<\xi_i<1\)). C is on the wrong side of the boundary (\(\xi_i>1\)).',
    7: 'Points A, B and C from Visualization 6, placed on the hinge loss curve.',
    8: r'Press Play or drag the slider. Adding the feature \(x_3=x_1^2+x_2^2\) lifts the points onto a paraboloid. There, a flat plane separates the classes, and in the original space this plane becomes a circle.',
    9: r'The model is trained on 300 points; to keep the plot readable, it shows a random 100 of them. Start with the overlapping fruit and the linear kernel, and change \(C\) while watching the cross-validation and test accuracy. Then switch to the delivery data and compare the kernels. Finally, change \(\gamma\) to see how the RBF boundary changes, and compare your settings with the best ones found by cross-validation.',
}

WIDE = {4, 8, 9}

# Header navigation: (target id, label)
NAV = [
    ('sec-2', 'Linear model'),
    ('sec-3', 'Margin'),
    ('sec-5', 'Soft margin'),
    ('sec-6', 'Hinge loss'),
    ('sec-9', 'Kernels'),
    ('viz-9', 'Playground'),
]


def figure(num: int, title: str, kind: str) -> str:
    cls = 'viz wide' if num in WIDE else 'viz'
    return (
        f'<figure class="{cls}" id="viz-{num}">\n'
        f'{FIG_BODY[num]}\n'
        f'<figcaption><span class="viz-label">Visualization {num}. {inline(title)}.</span> '
        f'{FIG_CAPTION[num]}</figcaption>\n'
        f'</figure>'
    )


# ---------- block markdown ----------
def convert(lines):
    out, toc = [], []
    i = 0
    block_start = ('$$', '#', '>', '|', '- ', '---', ':::')
    while i < len(lines):
        line = lines[i]
        st = line.strip()
        if not st:
            i += 1
            continue
        if st.startswith('::::'):
            # Optional deep-dive block:
            #   :::: deep-dive
            #   ::: intuition
            #   short intuitive version
            #   :::
            #   full version with derivations
            #   ::::
            j = i + 1
            while lines[j].strip() != '::::':
                j += 1
            body = lines[i + 1:j]
            intuition, full = [], body
            if body and any(l.strip() == '::: intuition' for l in body):
                a = next(k for k, l in enumerate(body) if l.strip() == '::: intuition')
                z = next(k for k in range(a + 1, len(body)) if body[k].strip() == ':::')
                intuition, full = body[a + 1:z], body[:a] + body[z + 1:]
            intuition_html, _ = convert(intuition)
            full_html, sub_toc = convert(full)
            toc.extend(sub_toc)
            # The block opens with a two-way switch, followed by the version it selects. The short
            # version is shown by default; opening the <details> swaps it for the full derivation
            # (CSS hides .intuition while the details element is open). Works without JS.
            out.append(
                '<div class="deep-dive">'
                '<details class="full"><summary>'
                '<span class="seg seg-short">Short version</span>'
                '<span class="seg seg-full">Full derivation</span>'
                f'</summary><div class="full-body">{full_html}</div></details>'
                f'<div class="intuition">{intuition_html}</div>'
                '</div>'
            )
            i = j + 1
            continue
        if st == '$$':
            j = i + 1
            body = []
            while lines[j].strip() != '$$':
                body.append(lines[j])
                j += 1
            out.append('<div class="eq"><div class="eq-body">\\[' + html.escape('\n'.join(body).strip(), quote=False) + '\\]</div></div>')
            i = j + 1
            continue
        if st.startswith('#'):
            level = len(st) - len(st.lstrip('#'))
            text = st[level:].strip()
            hid = heading_id(text)
            m = re.match(r'^(\d+(?:\.\d+)*)\.\s+(.*)$', text)
            if m:
                inner = f'<span class="sec-num">{m.group(1)}</span>{inline(m.group(2))}'
            else:
                inner = inline(text)
            out.append(f'<h{level} id="{hid}">{inner}</h{level}>')
            if level == 2:
                toc.append((hid, m.group(1) if m else '', plain(m.group(2) if m else text)))
            i += 1
            continue
        if st == '---':
            out.append('<hr>')
            i += 1
            continue
        if st.startswith('>'):
            j = i
            quote = []
            while j < len(lines) and lines[j].strip().startswith('>'):
                quote.append(lines[j].strip()[1:].strip())
                j += 1
            m = re.match(r'\*\*Visualization (\d+) \u2014 (.+?) \((\w+)\)\*\*', quote[0])
            if m:
                out.append(figure(int(m.group(1)), m.group(2), m.group(3)))
            else:
                out.append('<blockquote><p>' + inline(' '.join(q for q in quote if q)) + '</p></blockquote>')
            i = j
            continue
        if st.startswith('|'):
            rows = []
            while i < len(lines) and lines[i].strip().startswith('|'):
                rows.append([c.strip() for c in lines[i].strip().strip('|').split('|')])
                i += 1
            head, body = rows[0], rows[2:]
            t = ['<div class="table-wrap"><table><thead><tr>']
            t += [f'<th>{inline(c)}</th>' for c in head]
            t.append('</tr></thead><tbody>')
            for r in body:
                t.append('<tr>' + ''.join(f'<td>{inline(c)}</td>' for c in r) + '</tr>')
            t.append('</tbody></table></div>')
            out.append(''.join(t))
            continue
        if st.startswith('- '):
            items = []
            while i < len(lines) and lines[i].strip().startswith('- '):
                items.append(lines[i].strip()[2:])
                i += 1
            out.append('<ul>' + ''.join(f'<li>{inline(it)}</li>' for it in items) + '</ul>')
            continue
        para = []
        while i < len(lines) and lines[i].strip() and not lines[i].strip().startswith(block_start):
            para.append(lines[i].strip())
            i += 1
        out.append('<p>' + inline(' '.join(para)) + '</p>')
    return '\n'.join(out), toc


def main():
    lines = MD.read_text(encoding='utf-8').split('\n')
    # Hero: the H1 and the paragraphs before the first section.
    assert lines[0].startswith('# ')
    title_full = lines[0][2:].strip()
    title, _, subtitle = title_full.partition(':')
    first_h2 = next(i for i, l in enumerate(lines) if l.startswith('## '))
    lede_html, _ = convert(lines[1:first_h2])
    article_html, toc = convert(lines[first_h2:])

    nav = '\n      '.join(f'<a href="#{hid}">{label}</a>' for hid, label in NAV)
    tpl = (ROOT / 'template.html').read_text(encoding='utf-8')
    page = (
        tpl.replace('{{PAGE_TITLE}}', html.escape(title.strip()))
        .replace('{{SHORT_TITLE}}', html.escape(title.strip()))
        .replace('{{TITLE}}', html.escape(title_full))
        .replace('{{NAV}}', nav)
        .replace('{{LEDE}}', lede_html)
        .replace('{{ARTICLE}}', article_html)
    )
    # Cache-busting: tag each asset with a short hash of its content.
    for name in ('styles.css', 'svm-core.js', 'tuning.js', 'figures.js'):
        digest = hashlib.sha1((ROOT / name).read_bytes()).hexdigest()[:8]
        page = page.replace(f'"{name}"', f'"{name}?v={digest}"')
    (ROOT / 'index.html').write_text(page, encoding='utf-8')
    print(f'Built index.html ({len(page) // 1024} KB), {len(toc)} sections')


if __name__ == '__main__':
    main()
