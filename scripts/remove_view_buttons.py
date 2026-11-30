"""Remove the All/Kalimdor/Eastern Kingdoms view buttons and their plumbing."""
import re


def edit(path, fn):
    s = open(path, encoding='utf-8').read()
    s2 = fn(s)
    open(path, 'w', encoding='utf-8', newline='\n').write(s2)
    print('edited', path)


# 1) Toolbar template: drop the view-buttons group entirely
def fix_toolbar_html(s):
    s2, n = re.subn(
        r'      <div class="inline-flex rounded-lg bg-\[#141923\] p-1 border border-\[#3d311d\]">.*?</div>\n\n',
        '', s, count=1, flags=re.S)
    assert n == 1, 'view buttons block not found'
    return s2


# 2) Toolbar component: drop activeView input, viewChange output, view classes
def fix_toolbar_ts(s):
    s = s.replace(
        "import { AzerothZone, ViewType } from '../../models/zone.model';",
        "import { AzerothZone } from '../../models/zone.model';")
    s = re.sub(r'  activeView = input\.required<ViewType>\(\);\n', '', s)
    s = re.sub(r'  viewChange = output<ViewType>\(\);\n', '', s)
    s, n = re.subn(
        r"  readonly view(?:All|Kalimdor|Ek)Class = computed\(\(\) =>\n(?:.*\n)*?  \);\n\n",
        '', s)
    assert n == 3, f'expected 3 view computeds, removed {n}'
    return s


# 3) App template: remove activeView/viewChange bindings
def fix_app_html(s):
    s = re.sub(r'    \[activeView\]="activeView\(\)"\n', '', s)
    s = re.sub(r'    \(viewChange\)="setFocusView\(\$event\)"\n', '', s)
    s = re.sub(r'        \[activeView\]="activeView\(\)"\n', '', s)
    return s


# 4) App component: drop activeView signal + setFocusView + ViewType import
def fix_app_ts(s):
    s = re.sub(r'  ViewType\n', '', s, count=1)
    s = re.sub(r"  activeView = signal<ViewType>\('all'\);\n", '', s)
    s, n = re.subn(
        r'  setFocusView\(view: ViewType\): void \{\n(?:.*\n)*?  \}\n\n',
        '', s)
    assert n == 1, f'setFocusView not removed ({n})'
    return s


# 5) Map component: drop the now-unused activeView input
def fix_map_ts(s):
    s, n = re.subn(r'  activeView = input\.required<ViewType>\(\);\n', '', s)
    assert n == 1, f'activeView input not removed ({n})'
    return s


edit('src/app/components/toolbar/toolbar.component.html', fix_toolbar_html)
edit('src/app/components/toolbar/toolbar.component.ts', fix_toolbar_ts)
edit('src/app/app.component.html', fix_app_html)
edit('src/app/app.component.ts', fix_app_ts)
edit('src/app/components/map/map.component.ts', fix_map_ts)
print('done')