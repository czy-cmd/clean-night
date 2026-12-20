# -*- coding: utf-8 -*-
"""
码头·清夜 4.0 本地版 · 一键构建
================================
产物：installer/dist/CleanNight-Setup.exe（Inno Setup 6 安装程序），并复制一份到 4.0\\CleanNight-Setup.exe

步骤：
  1. make_icon.py 生成 app.ico
  2. 准备 app\\：web\\（4.0 的 index.html + css\\ + js\\ 整份）+ app.ico + 使用说明（iss 直接引用）
  3. PyInstaller 打包 CleanNight.exe（--onefile --windowed，内嵌 app.ico）
  4. ISCC 编译 setup.iss

用法：C:\\Users\\54215\\AppData\\Local\\Programs\\Python\\Python311\\python.exe build.py [--keep-build]
"""
import hashlib
import os
import re
import shutil
import subprocess
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)                       # 4.0/
APP = os.path.join(HERE, 'app')
BUILD = os.path.join(HERE, 'build')
DIST = os.path.join(HERE, 'dist')

ISCC_CANDS = [
    os.path.join(os.environ.get('LOCALAPPDATA', ''), 'Programs', 'Inno Setup 6', 'ISCC.exe'),
    r'C:\Program Files (x86)\Inno Setup 6\ISCC.exe',
    r'C:\Program Files\Inno Setup 6\ISCC.exe',
]


def sha256(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def game_version():
    s = open(os.path.join(ROOT, 'js', 'data.js'), encoding='utf-8').read()
    major = re.search(r"GAME_MAJOR\s*=\s*'([^']+)'", s).group(1)
    rc = int(re.search(r'RC_NO\s*=\s*(\d+)', s).group(1))
    return '%s r.c. %d' % (major, rc), 'v%s - r.c. %d' % (major, rc)


def run(cmd, cwd=None):
    print('>>', ' '.join(cmd))
    t0 = time.time()
    p = subprocess.run(cmd, cwd=cwd)
    if p.returncode != 0:
        raise SystemExit('command failed (%d): %s' % (p.returncode, cmd[0]))
    print('   done in %.1fs' % (time.time() - t0))


def main():
    keep = '--keep-build' in sys.argv
    ver_cn, ver_short = game_version()
    iss_txt = open(os.path.join(HERE, 'setup.iss'), encoding='utf-8-sig').read()
    m = re.search(r'#define MyAppVersion "([^"]+)"', iss_txt)
    iss_ver = m.group(1) if m else '?'
    print('game version :', ver_short, '| iss version:', iss_ver)
    if iss_ver != ver_cn:
        raise SystemExit('版本不一致：data.js=%s，setup.iss=%s —— 先把 setup.iss 的 MyAppVersion / MyAppVerNum 改成一致' % (ver_cn, iss_ver))

    # 1) 图标
    sys.path.insert(0, HERE)
    import make_icon
    make_icon.build_icon(os.path.join(HERE, 'app.ico'))
    print('app.ico ok,', os.path.getsize(os.path.join(HERE, 'app.ico')), 'bytes')

    # 2) app/ 负载
    if os.path.isdir(APP):
        shutil.rmtree(APP)
    os.makedirs(os.path.join(APP, 'web'))
    shutil.copyfile(os.path.join(ROOT, 'index.html'), os.path.join(APP, 'web', 'index.html'))
    shutil.copytree(os.path.join(ROOT, 'css'), os.path.join(APP, 'web', 'css'))
    shutil.copytree(os.path.join(ROOT, 'js'), os.path.join(APP, 'web', 'js'))
    shutil.copyfile(os.path.join(HERE, 'app.ico'), os.path.join(APP, 'app.ico'))
    n_web = sum(len(fs) for _, _, fs in os.walk(os.path.join(APP, 'web')))
    print('web files copied:', n_web)

    # 3) PyInstaller → CleanNight.exe
    if os.path.isdir(BUILD):
        shutil.rmtree(BUILD)
    os.makedirs(BUILD)
    py = sys.executable
    run([
        py, '-m', 'PyInstaller', '--noconfirm', '--clean', '--onefile', '--windowed',
        '--name', 'CleanNight',
        '--icon', os.path.join(HERE, 'app.ico'),
        '--add-data', os.path.join(HERE, 'app.ico') + ';.',
        '--distpath', os.path.join(BUILD, 'dist'),
        '--workpath', os.path.join(BUILD, 'work'),
        '--specpath', os.path.join(BUILD, 'spec'),
        os.path.join(HERE, 'launcher.py'),
    ], cwd=HERE)
    built = os.path.join(BUILD, 'dist', 'CleanNight.exe')
    if not os.path.isfile(built):
        raise SystemExit('PyInstaller 没产出 CleanNight.exe')
    shutil.copyfile(built, os.path.join(APP, 'CleanNight.exe'))
    print('CleanNight.exe:', os.path.getsize(os.path.join(APP, 'CleanNight.exe')), 'bytes')

    # 4) Inno Setup
    iscc = next((p for p in ISCC_CANDS if p and os.path.isfile(p)), None)
    if not iscc:
        raise SystemExit('找不到 ISCC.exe（Inno Setup 6）')
    if os.path.isdir(DIST):
        shutil.rmtree(DIST)
    run([iscc, '/Qp', os.path.join(HERE, 'setup.iss')], cwd=HERE)
    out = os.path.join(DIST, 'CleanNight-Setup.exe')
    if not os.path.isfile(out):
        raise SystemExit('ISCC 没产出 dist/CleanNight-Setup.exe')
    shutil.copyfile(out, os.path.join(ROOT, 'CleanNight-Setup.exe'))

    if not keep:
        shutil.rmtree(BUILD, ignore_errors=True)

    print('')
    print('SETUP :', out)
    print('SIZE  :', os.path.getsize(out), 'bytes (%.2f MB)' % (os.path.getsize(out) / 1048576.0))
    print('SHA256:', sha256(out))
    print('COPY  :', os.path.join(ROOT, 'CleanNight-Setup.exe'))


if __name__ == '__main__':
    main()
