"""Key layout shared by the legend texture and the model. UK, tenkeyless with
one navigation column. Units are decimetres, centred on the keyboard."""
U = 0.187
GAP = 0.028
ROWS = [
    ('fn', [('esc', 1)] + [(f'F{i}', 14 / 15 * 1) for i in range(1, 13)] + [('prt', 1), ('ins', 1), ('del', .8)]),
    ('n', [('`', 1)] + [(c, 1) for c in '1234567890-='] + [('back', 2), ('home', 1)]),
    ('n', [('tab', 1.5)] + [(c, 1) for c in 'QWERTYUIOP[]'] + [('enter', 1.5), ('pgup', 1)]),
    ('n', [('caps', 1.75)] + [(c, 1) for c in "ASDFGHJKL;'#"] + [('', 1.25), ('pgdn', 1)]),
    ('n', [('shift', 1.25), ('\\', 1)] + [(c, 1) for c in 'ZXCVBNM,./'] + [('shift', 1.75), ('\u2191', 1), ('end', 1)]),
    ('n', [('ctrl', 1.25), ('fn', 1), ('alt', 1.25), ('', 6.25), ('alt', 1.25), ('ctrl', 2), ('\u2190', 1), ('\u2193', 1), ('\u2192', 1)]),
]
HEIGHTS = {'fn': 0.62, 'n': 1.0}
SPAN_X = 16 * U
SPAN_Y = sum(HEIGHTS[r] for r, _ in ROWS) * U
NAME = ['B', 'E', 'R', 'K', 'T', 'A', 'N']

KEYS = []
_y = SPAN_Y / 2
for _kind, _row in ROWS:
    _h = HEIGHTS[_kind] * U
    _scale = 16 / sum(w for _, w in _row)
    _x = -SPAN_X / 2
    for _label, _w in _row:
        _ww = _w * U * _scale
        KEYS.append(dict(label=_label, x=_x + _ww / 2, y=_y - _h / 2, w=_ww - GAP, h=_h - GAP))
        _x += _ww
    _y -= _h
