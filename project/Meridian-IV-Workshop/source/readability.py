"""Workshop copy and keyboard focus in the standalone template."""
def apply(page):
    def swap(old,new):
        nonlocal page
        assert old in page, old
        page=page.replace(old,new,1)
    swap('</style>', '''#helpPage h3{font-size:16px;margin:18px 0 8px}
#helpPage ol{padding-left:22px;line-height:1.5;font-size:14px}
#helpPage li{padding-left:3px;margin-bottom:9px}
#helpPage li::marker{font-weight:bold;color:#9a561e}
#helpPage details{border-top:1px solid #132b451a;font-size:14px}
#helpPage summary{padding:13px 0;cursor:pointer;font-weight:600}
#helpPage details[open] summary{padding-bottom:3px}
#helpPage summary::marker{color:#966125}
#benchPanel #setupPage p{margin:14px 0 9px}
#benchPanel #gaugePage canvas{touch-action:none}
#nodes #gaugeHint{display:block;text-align:center;margin:7px 0 1px;font-size:11px}
#nodes #gaugeHint[hidden]{display:none}
</style>''')
    swap('<dl><dt>1× / 3× / 6×', '  <details><summary>Keyboard and speed</summary><dl><dt>1× / 3× / 6×')
    swap('In / out by one graduation','Move in / out by the selected step')
    swap('Half step with ↑ ↓. Quick feed with ← →.', 'Half step with ↑ ↓. Quick feed with ← →. Hold Shift while dragging for fine control.')
    swap('Shift-drag to pan.</dd></dl>','Shift-drag to pan.</dd><dt>E · H</dt><dd>Explode · hide controls</dd></dl></details>')
    swap('This is a rehearsal. Torque, hand speed, wax resistance and play are estimates. The real machine has no automatic stops. Check the printed parts, blank, tool, workholding and clearance as described in the field book. Never force a bind.', 'This prototype is unprinted. Loads and clearances are estimates. Check the fit before turning real wax. Never force a bind.')
    swap('Loading replaces your cut. The simulator centers the new blank, seats the points and resets the dials. Use Ø26 soft wax for the actual first trial.', 'Loading replaces the wax and resets both dials.')
    i=page.index('  <p>Loading replaces the wax')
    j=page.index('  <div class="settingName">Bearing drag',i)
    k=page.index('  <button id="loadBlank"',j)
    page=page[:i]+page[j:k]+page[i:j]+page[k:]
    swap('Practice wax <span>Illustrative resistance</span>', 'Wax')
    swap('Feed backlash <span>Simulated settings</span>', 'Feed backlash')
    swap('Bearing drag <small>Trial torque in N·mm</small>', 'Bearing drag <span>N·mm</span>')
    swap('Changing the goal keeps your wax. The fine gold line marks the target. Cut all the way around without going past it.', 'Changing goals keeps your cut. Follow the gold line in Feed and finish each pass with a full turn.')
    return page
