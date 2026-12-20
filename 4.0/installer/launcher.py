# -*- coding: utf-8 -*-
"""
码头·清夜 本地版 · CleanNight.exe（源码）
=========================================
- 在 127.0.0.1 起本地 HTTP 服务，把 <程序目录>\\web 挂成网页（默认 http://127.0.0.1:4173/）
- 存档：<程序目录>\\data\\save.json（GET / POST /api/save；原子写 + 上一份留 .bak）
- 返回 index.html 时在 </head> 前注入 window.__CN_LOCAL__，前端据此把主存档切到 JSON 文件
- 系统托盘常驻（纯 ctypes：Shell_NotifyIconW）：右键 = 打开游戏 / 打开存档目录 / 复制访问地址 / 退出
- 单实例：再次运行只打开浏览器；端口被别的程序占了就往后找（4173~4188）

命令行（调试 / 测试用）：
  --port N        只用指定端口（不扫描）
  --no-tray       不起托盘，直接跑服务（前台阻塞）
  --no-open       不自动打开浏览器
  --web-dir DIR   覆盖网页目录
  --data-dir DIR  覆盖存档目录
"""
import ctypes
import ctypes.wintypes as wt
import json
import os
import shutil
import socket
import sys
import threading
import time
import urllib.request
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import unquote, urlparse

APP_ID = 'clean-night'
APP_TITLE = '码头·清夜 本地版'
APP_VERSION = 'v4.0 - r.c. 2'
DEFAULT_PORT = 4173
PORT_TRIES = 16
MAX_BODY = 4 * 1024 * 1024

STATE = {'port': 0, 'web_dir': '', 'data_dir': '', 'save_path': '', 'label': 'data\\save.json', 'started': 0}
SAVE_LOCK = threading.Lock()

MIME = {
    '.html': 'text/html; charset=utf-8',
    '.htm': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.txt': 'text/plain; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
}


def exe_dir():
    if getattr(sys, 'frozen', False):
        return os.path.dirname(os.path.abspath(sys.executable))
    return os.path.dirname(os.path.abspath(__file__))


def res_dir():
    return getattr(sys, '_MEIPASS', exe_dir())


def parse_args(argv):
    o = {'port': None, 'no_tray': False, 'no_open': False, 'web_dir': None, 'data_dir': None}
    i = 0
    while i < len(argv):
        a = argv[i]
        if a == '--port' and i + 1 < len(argv):
            o['port'] = int(argv[i + 1]); i += 2; continue
        if a.startswith('--port='):
            o['port'] = int(a.split('=', 1)[1])
        elif a == '--no-tray':
            o['no_tray'] = True
        elif a == '--no-open':
            o['no_open'] = True
        elif a == '--web-dir' and i + 1 < len(argv):
            o['web_dir'] = argv[i + 1]; i += 2; continue
        elif a == '--data-dir' and i + 1 < len(argv):
            o['data_dir'] = argv[i + 1]; i += 2; continue
        i += 1
    return o


def pick_web_dir(arg):
    cands = []
    if arg:
        cands.append(arg)
    cands += [os.path.join(exe_dir(), 'web'), os.path.join(res_dir(), 'web')]
    for d in cands:
        if os.path.isfile(os.path.join(d, 'index.html')):
            return os.path.abspath(d)
    return os.path.abspath(cands[0])


def pick_data_dir(arg):
    if arg:
        os.makedirs(arg, exist_ok=True)
        return os.path.abspath(arg)
    cands = [
        os.path.join(exe_dir(), 'data'),
        os.path.join(os.environ.get('LOCALAPPDATA', os.path.expanduser('~')), 'CleanNight', 'data'),
    ]
    for d in cands:
        try:
            os.makedirs(d, exist_ok=True)
            t = os.path.join(d, '.wtest')
            with open(t, 'w') as f:
                f.write('ok')
            os.remove(t)
            return os.path.abspath(d)
        except Exception:
            continue
    return os.path.abspath(cands[-1])


def make_label(data_dir):
    try:
        rel = os.path.relpath(data_dir, exe_dir())
        if not rel.startswith('..') and os.path.splitdrive(os.path.abspath(data_dir))[0].lower() == os.path.splitdrive(exe_dir())[0].lower():
            return rel.replace('/', '\\') + '\\save.json' if rel not in ('.', '') else 'save.json'
    except Exception:
        pass
    return os.path.join(data_dir, 'save.json')


def _dbg(msg):
    """调试日志：仅当环境变量 CN_DEBUG_LOG 指向一个文件路径时写入（正常使用零开销）。"""
    p = os.environ.get('CN_DEBUG_LOG')
    if not p:
        return
    try:
        with open(p, 'a', encoding='utf-8') as f:
            f.write('%.3f %s\n' % (time.time() % 10000, msg))
    except Exception:
        pass


def fatal(msg):
    try:
        ctypes.windll.user32.MessageBoxW(None, msg, APP_TITLE, 0x10)
    except Exception:
        pass


# ------------------------------------------------------------------ 存档读写
def read_save():
    """返回 (data, note)。文件不存在 → (None, 'missing')；坏档改名 .bad 后尝试 .bak 恢复。"""
    p = STATE['save_path']
    if not os.path.exists(p):
        return None, 'missing'
    try:
        with open(p, 'r', encoding='utf-8') as f:
            d = json.load(f)
        if isinstance(d, dict):
            return d, 'ok'
        raise ValueError('not an object')
    except Exception:
        pass
    # 坏档：留证据，尝试 .bak
    try:
        bad = p + '.bad-' + time.strftime('%Y%m%d-%H%M%S')
        os.replace(p, bad)
    except Exception:
        bad = None
    bak = p + '.bak'
    if os.path.exists(bak):
        try:
            with open(bak, 'r', encoding='utf-8') as f:
                d = json.load(f)
            if isinstance(d, dict):
                try:
                    shutil.copyfile(bak, p)
                except Exception:
                    pass
                return d, 'recovered-from-bak'
        except Exception:
            pass
    return None, 'corrupt'


def write_save(data):
    p = STATE['save_path']
    os.makedirs(os.path.dirname(p), exist_ok=True)
    raw = json.dumps(data, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
    tmp = p + '.tmp'
    with open(tmp, 'wb') as f:
        f.write(raw)
        f.flush()
        os.fsync(f.fileno())
    if os.path.exists(p):
        try:
            shutil.copyfile(p, p + '.bak')
        except Exception:
            pass
    os.replace(tmp, p)
    return len(raw)


# ------------------------------------------------------------------ HTTP
class Handler(BaseHTTPRequestHandler):
    server_version = 'CleanNightLocal/4.0'
    protocol_version = 'HTTP/1.1'

    def log_message(self, *a):
        pass

    # ---- helpers
    def _origin_ok(self):
        o = (self.headers.get('Origin') or '').strip().lower()
        if not o:
            return True
        port = STATE['port']
        return o in ('http://127.0.0.1:%d' % port, 'http://localhost:%d' % port)

    def _host_ok(self):
        host = (self.headers.get('Host') or '').strip().lower()
        port = STATE['port']
        return host in ('127.0.0.1:%d' % port, 'localhost:%d' % port)

    def _send(self, code, body, ctype='application/json; charset=utf-8', cache='no-store'):
        if isinstance(body, str):
            body = body.encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', cache)
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.end_headers()
        if self.command != 'HEAD':
            try:
                self.wfile.write(body)
            except Exception:
                pass

    def _json(self, obj, code=200):
        self._send(code, json.dumps(obj, ensure_ascii=False), 'application/json; charset=utf-8')

    # ---- GET / HEAD
    def do_GET(self):
        _dbg('GET ' + self.path)
        if not self._host_ok():
            return self._json({'ok': False, 'error': 'bad host'}, 403)
        u = urlparse(self.path)
        path = unquote(u.path)
        if path == '/api/ping':
            return self._json({
                'ok': True, 'app': APP_ID, 'local': True, 'version': APP_VERSION,
                'port': STATE['port'], 'saveLabel': STATE['label'],
            })
        if path == '/api/save':
            with SAVE_LOCK:
                data, note = read_save()
            return self._json({'ok': True, 'data': data, 'note': note})
        if path == '/api/shutdown':
            return self._json({'ok': False, 'error': 'not allowed'}, 403)
        return self._serve_static(path)

    def do_HEAD(self):
        return self.do_GET()

    def _serve_static(self, path):
        web = STATE['web_dir']
        if path in ('', '/'):
            path = '/index.html'
        rel = path.lstrip('/').replace('\\', '/')
        full = os.path.normpath(os.path.join(web, rel))
        if not (full == web or full.startswith(web + os.sep)):
            return self._send(403, 'forbidden', 'text/plain; charset=utf-8')
        if os.path.isdir(full):
            full = os.path.join(full, 'index.html')
        if not os.path.isfile(full):
            return self._send(404, 'not found', 'text/plain; charset=utf-8')
        ext = os.path.splitext(full)[1].lower()
        ctype = MIME.get(ext, 'application/octet-stream')
        try:
            with open(full, 'rb') as f:
                body = f.read()
        except Exception:
            return self._send(500, 'read error', 'text/plain; charset=utf-8')
        if full.lower().endswith('index.html'):
            # 注入本地版标记（在线版没有这段，前端 CN_LOCAL.on=false）
            info = {
                'local': True, 'version': APP_VERSION, 'port': STATE['port'],
                'saveLabel': STATE['label'],
            }
            mark = ('<script>window.__CN_LOCAL__=' + json.dumps(info, ensure_ascii=False) + ';</script>\n').encode('utf-8')
            txt = body
            if b'</head>' in txt:
                txt = txt.replace(b'</head>', mark + b'</head>', 1)
            body = txt
            cache = 'no-store'
        else:
            cache = 'no-cache'
        return self._send(200, body, ctype, cache)

    # ---- POST
    def do_POST(self):
        _dbg('POST ' + self.path)
        if not self._host_ok():
            return self._json({'ok': False, 'error': 'bad host'}, 403)
        u = urlparse(self.path)
        path = unquote(u.path)
        if path != '/api/save':
            return self._json({'ok': False, 'error': 'not found'}, 404)
        if not self._origin_ok():
            return self._json({'ok': False, 'error': 'bad origin'}, 403)
        try:
            n = int(self.headers.get('Content-Length') or 0)
        except Exception:
            n = -1
        if n < 0 or n > MAX_BODY:
            return self._json({'ok': False, 'error': 'too large'}, 413)
        try:
            raw = self.rfile.read(n) if n else b''
            obj = json.loads(raw.decode('utf-8'))
            if not isinstance(obj, dict):
                raise ValueError('body not object')
            data = obj.get('data', obj)
            if not isinstance(data, dict):
                raise ValueError('data not object')
            with SAVE_LOCK:
                size = write_save(data)
            return self._json({'ok': True, 'bytes': size})
        except Exception as e:
            return self._json({'ok': False, 'error': str(e)}, 400)


class Server(ThreadingHTTPServer):
    allow_reuse_address = False
    daemon_threads = True


# ------------------------------------------------------------------ 单实例 / 端口
# 单实例用命名互斥量（按登录会话隔离）+ %LOCALAPPDATA%\CleanNight\runtime.json（记当前端口）。
# 不再逐个端口 HTTP 探测：本机连未监听端口每次要约 0.3 秒，16 个端口就会把启动拖慢 5 秒。
MUTEX_NAME = 'Local\\CleanNightLocal_v4'
_k32le = ctypes.WinDLL('kernel32', use_last_error=True)
_k32le.CreateMutexW.argtypes = [ctypes.c_void_p, wt.BOOL, wt.LPCWSTR]
_k32le.CreateMutexW.restype = wt.HANDLE
_KEEP = []


def acquire_single():
    """返回 True 表示已有实例在跑；False 表示本进程成为唯一实例（互斥量句柄保留到进程退出）。"""
    h = _k32le.CreateMutexW(None, False, MUTEX_NAME)
    err = ctypes.get_last_error()
    if h:
        _KEEP.append(h)
    return bool(h) and err == 183  # ERROR_ALREADY_EXISTS


def runtime_path():
    base = os.environ.get('LOCALAPPDATA') or os.path.expanduser('~')
    return os.path.join(base, 'CleanNight', 'runtime.json')


def write_runtime(port):
    try:
        p = runtime_path()
        os.makedirs(os.path.dirname(p), exist_ok=True)
        tmp = p + '.tmp'
        with open(tmp, 'w', encoding='utf-8') as f:
            json.dump({'port': port, 'pid': os.getpid(), 'started': STATE['started'], 'version': APP_VERSION}, f)
        os.replace(tmp, p)
    except Exception:
        pass


def clear_runtime():
    try:
        p = runtime_path()
        if os.path.exists(p):
            with open(p, 'r', encoding='utf-8') as f:
                j = json.load(f)
            if j.get('pid') == os.getpid():
                os.remove(p)
    except Exception:
        pass


def read_runtime_port():
    try:
        with open(runtime_path(), 'r', encoding='utf-8') as f:
            j = json.load(f)
        p = int(j.get('port') or 0)
        if 1 <= p <= 65535:
            return p
    except Exception:
        pass
    return None


# ------------------------------------------------------------------ 系统托盘（ctypes）
user32 = ctypes.windll.user32
shell32 = ctypes.windll.shell32
kernel32 = ctypes.windll.kernel32

LRESULT = ctypes.c_ssize_t
WNDPROC = ctypes.WINFUNCTYPE(LRESULT, wt.HWND, wt.UINT, ctypes.c_size_t, LRESULT)

WM_DESTROY = 0x0002
WM_CLOSE = 0x0010
WM_COMMAND = 0x0111
WM_NULL = 0x0000
WM_APP = 0x8000
WM_TRAY = WM_APP + 1
WM_RBUTTONUP = 0x0205
WM_CONTEXTMENU = 0x007B
WM_LBUTTONUP = 0x0202
WM_LBUTTONDBLCLK = 0x0203

NIM_ADD, NIM_MODIFY, NIM_DELETE = 0, 1, 2
NIF_MESSAGE, NIF_ICON, NIF_TIP, NIF_INFO = 0x1, 0x2, 0x4, 0x10
NIIF_INFO = 0x1

MF_STRING, MF_SEPARATOR = 0x0, 0x800
TPM_RIGHTBUTTON, TPM_RETURNCMD, TPM_NONOTIFY = 0x2, 0x100, 0x80
IMAGE_ICON, LR_LOADFROMFILE = 1, 0x10
CF_UNICODETEXT = 13
GMEM_MOVEABLE = 0x0002

CMD_OPEN, CMD_DATA, CMD_COPY, CMD_EXIT = 101, 102, 103, 104


class GUID(ctypes.Structure):
    _fields_ = [('Data1', wt.DWORD), ('Data2', wt.WORD), ('Data3', wt.WORD), ('Data4', ctypes.c_ubyte * 8)]


class NOTIFYICONDATAW(ctypes.Structure):
    _fields_ = [
        ('cbSize', wt.DWORD), ('hWnd', wt.HWND), ('uID', wt.UINT), ('uFlags', wt.UINT),
        ('uCallbackMessage', wt.UINT), ('hIcon', wt.HICON), ('szTip', wt.WCHAR * 128),
        ('dwState', wt.DWORD), ('dwStateMask', wt.DWORD), ('szInfo', wt.WCHAR * 256),
        ('uVersion', wt.UINT), ('szInfoTitle', wt.WCHAR * 64), ('dwInfoFlags', wt.DWORD),
        ('guidItem', GUID), ('hBalloonIcon', wt.HICON),
    ]


class WNDCLASSW(ctypes.Structure):
    _fields_ = [
        ('style', wt.UINT), ('lpfnWndProc', WNDPROC), ('cbClsExtra', ctypes.c_int),
        ('cbWndExtra', ctypes.c_int), ('hInstance', wt.HINSTANCE), ('hIcon', wt.HICON),
        ('hCursor', wt.HANDLE), ('hbrBackground', wt.HBRUSH), ('lpszMenuName', wt.LPCWSTR),
        ('lpszClassName', wt.LPCWSTR),
    ]


class MSG(ctypes.Structure):
    _fields_ = [
        ('hwnd', wt.HWND), ('message', wt.UINT), ('wParam', ctypes.c_size_t), ('lParam', LRESULT),
        ('time', wt.DWORD), ('pt', wt.POINT),
    ]


def _winapi():
    user32.DefWindowProcW.argtypes = [wt.HWND, wt.UINT, ctypes.c_size_t, LRESULT]
    user32.DefWindowProcW.restype = LRESULT
    user32.CreateWindowExW.argtypes = [wt.DWORD, wt.LPCWSTR, wt.LPCWSTR, wt.DWORD, ctypes.c_int, ctypes.c_int,
                                       ctypes.c_int, ctypes.c_int, wt.HWND, wt.HMENU, wt.HINSTANCE, wt.LPVOID]
    user32.CreateWindowExW.restype = wt.HWND
    user32.RegisterClassW.argtypes = [ctypes.POINTER(WNDCLASSW)]
    user32.RegisterClassW.restype = wt.ATOM
    user32.UnregisterClassW.argtypes = [wt.LPCWSTR, wt.HINSTANCE]
    shell32.Shell_NotifyIconW.argtypes = [wt.DWORD, ctypes.POINTER(NOTIFYICONDATAW)]
    shell32.Shell_NotifyIconW.restype = wt.BOOL
    user32.LoadImageW.argtypes = [wt.HINSTANCE, wt.LPCWSTR, wt.UINT, ctypes.c_int, ctypes.c_int, wt.UINT]
    user32.LoadImageW.restype = wt.HANDLE
    user32.LoadIconW.argtypes = [wt.HINSTANCE, ctypes.c_void_p]
    user32.LoadIconW.restype = wt.HICON
    user32.DestroyIcon.argtypes = [wt.HICON]
    user32.DestroyIcon.restype = wt.BOOL
    user32.CreatePopupMenu.restype = wt.HMENU
    user32.AppendMenuW.argtypes = [wt.HMENU, wt.UINT, ctypes.c_size_t, wt.LPCWSTR]
    user32.AppendMenuW.restype = wt.BOOL
    user32.SetMenuDefaultItem.argtypes = [wt.HMENU, wt.UINT, wt.UINT]
    user32.TrackPopupMenu.argtypes = [wt.HMENU, wt.UINT, ctypes.c_int, ctypes.c_int, ctypes.c_int, wt.HWND, ctypes.c_void_p]
    user32.TrackPopupMenu.restype = wt.BOOL
    user32.DestroyMenu.argtypes = [wt.HMENU]
    user32.SetForegroundWindow.argtypes = [wt.HWND]
    user32.PostMessageW.argtypes = [wt.HWND, wt.UINT, ctypes.c_size_t, LRESULT]
    user32.PostQuitMessage.argtypes = [ctypes.c_int]
    user32.GetMessageW.argtypes = [ctypes.POINTER(MSG), wt.HWND, wt.UINT, wt.UINT]
    user32.GetMessageW.restype = wt.BOOL
    user32.TranslateMessage.argtypes = [ctypes.POINTER(MSG)]
    user32.DispatchMessageW.argtypes = [ctypes.POINTER(MSG)]
    user32.DispatchMessageW.restype = LRESULT
    user32.DestroyWindow.argtypes = [wt.HWND]
    user32.RegisterWindowMessageW.argtypes = [wt.LPCWSTR]
    user32.RegisterWindowMessageW.restype = wt.UINT
    user32.GetCursorPos.argtypes = [ctypes.POINTER(wt.POINT)]
    user32.OpenClipboard.argtypes = [wt.HWND]
    user32.EmptyClipboard.restype = wt.BOOL
    user32.SetClipboardData.argtypes = [wt.UINT, wt.HANDLE]
    user32.SetClipboardData.restype = wt.HANDLE
    user32.CloseClipboard.restype = wt.BOOL
    kernel32.GetModuleHandleW.argtypes = [wt.LPCWSTR]
    kernel32.GetModuleHandleW.restype = wt.HMODULE
    kernel32.GlobalAlloc.argtypes = [wt.UINT, ctypes.c_size_t]
    kernel32.GlobalAlloc.restype = wt.HGLOBAL
    kernel32.GlobalLock.argtypes = [wt.HGLOBAL]
    kernel32.GlobalLock.restype = wt.LPVOID
    kernel32.GlobalUnlock.argtypes = [wt.HGLOBAL]
    kernel32.GlobalUnlock.restype = wt.BOOL


def _copy_text(s):
    try:
        if not user32.OpenClipboard(None):
            return False
        try:
            user32.EmptyClipboard()
            data = (s + '\0').encode('utf-16-le')
            h = kernel32.GlobalAlloc(GMEM_MOVEABLE, len(data))
            if not h:
                return False
            p = kernel32.GlobalLock(h)
            ctypes.memmove(p, data, len(data))
            kernel32.GlobalUnlock(h)
            user32.SetClipboardData(CF_UNICODETEXT, h)
            return True
        finally:
            user32.CloseClipboard()
    except Exception:
        return False


def run_tray(srv, url, data_dir):
    """主线程：创建隐藏窗口 + 托盘图标 + 消息循环；退出菜单后关闭服务并返回。"""
    _dbg('run_tray: begin')
    _winapi()
    hinst = kernel32.GetModuleHandleW(None)
    _dbg('run_tray: hinst=%s' % hinst)

    hicon = None
    ico_path = os.path.join(res_dir(), 'app.ico')
    if os.path.exists(ico_path):
        hicon = user32.LoadImageW(None, ico_path, IMAGE_ICON, 32, 32, LR_LOADFROMFILE)
    if not hicon:
        hicon = user32.LoadIconW(None, ctypes.c_void_p(32512))
    if not hicon:
        hicon = None

    state = {'nid': None, 'taskbar_msg': user32.RegisterWindowMessageW('TaskbarCreated')}

    def open_game():
        try:
            webbrowser.open(url)
        except Exception:
            pass

    def open_data():
        try:
            os.startfile(data_dir)
        except Exception:
            pass

    def show_menu(hwnd):
        hmenu = user32.CreatePopupMenu()
        user32.AppendMenuW(hmenu, MF_STRING, CMD_OPEN, '打开游戏')
        user32.AppendMenuW(hmenu, MF_STRING, CMD_DATA, '打开存档目录')
        user32.AppendMenuW(hmenu, MF_STRING, CMD_COPY, '复制访问地址')
        user32.AppendMenuW(hmenu, MF_SEPARATOR, 0, None)
        user32.AppendMenuW(hmenu, MF_STRING, CMD_EXIT, '退出（停止本地服务）')
        user32.SetMenuDefaultItem(hmenu, CMD_OPEN, 0)
        pt = wt.POINT()
        user32.GetCursorPos(ctypes.byref(pt))
        user32.SetForegroundWindow(hwnd)
        cmd = user32.TrackPopupMenu(hmenu, TPM_RIGHTBUTTON | TPM_RETURNCMD | TPM_NONOTIFY, pt.x, pt.y, 0, hwnd, None)
        user32.PostMessageW(hwnd, WM_NULL, 0, 0)
        user32.DestroyMenu(hmenu)
        if cmd:
            user32.PostMessageW(hwnd, WM_COMMAND, cmd, 0)

    def add_icon():
        nid = NOTIFYICONDATAW()
        nid.cbSize = ctypes.sizeof(NOTIFYICONDATAW)
        nid.hWnd = state['hwnd']
        nid.uID = 1
        nid.uFlags = NIF_MESSAGE | NIF_ICON | NIF_TIP
        nid.uCallbackMessage = WM_TRAY
        nid.hIcon = hicon
        nid.szTip = (APP_TITLE + ' · ' + url)[:127]
        ok = shell32.Shell_NotifyIconW(NIM_ADD, ctypes.byref(nid))
        state['nid'] = nid
        return bool(ok)

    def wndproc(hwnd, msg, wp, lp):
        try:
            if msg == WM_TRAY:
                ev = lp & 0xFFFF
                if ev in (WM_RBUTTONUP, WM_CONTEXTMENU):
                    show_menu(hwnd)
                elif ev in (WM_LBUTTONDBLCLK, WM_LBUTTONUP):
                    open_game()
                return 0
            if msg == WM_COMMAND:
                cmd = wp & 0xFFFF
                if cmd == CMD_OPEN:
                    open_game()
                elif cmd == CMD_DATA:
                    open_data()
                elif cmd == CMD_COPY:
                    _copy_text(url)
                elif cmd == CMD_EXIT:
                    user32.DestroyWindow(hwnd)
                return 0
            if msg == WM_CLOSE:
                user32.DestroyWindow(hwnd)
                return 0
            if msg == WM_DESTROY:
                nid = state.get('nid')
                if nid is not None:
                    try:
                        shell32.Shell_NotifyIconW(NIM_DELETE, ctypes.byref(nid))
                    except Exception:
                        pass
                user32.PostQuitMessage(0)
                return 0
            if state['taskbar_msg'] and msg == state['taskbar_msg']:
                add_icon()
                return 0
        except Exception:
            pass
        return user32.DefWindowProcW(hwnd, msg, wp, lp)

    proc = WNDPROC(wndproc)

    wc = WNDCLASSW()
    wc.style = 0
    wc.lpfnWndProc = proc
    wc.cbClsExtra = 0
    wc.cbWndExtra = 0
    wc.hInstance = hinst
    wc.hIcon = hicon
    wc.hCursor = None
    wc.hbrBackground = None
    wc.lpszMenuName = None
    wc.lpszClassName = 'CleanNightTrayWnd'
    try:
        user32.UnregisterClassW('CleanNightTrayWnd', hinst)
    except Exception:
        pass
    user32.RegisterClassW(ctypes.byref(wc))
    hwnd = user32.CreateWindowExW(0, 'CleanNightTrayWnd', 'CleanNight', 0, 0, 0, 0, 0, None, None, hinst, None)
    state['hwnd'] = hwnd

    _dbg('run_tray: hwnd=%s, adding icon' % hwnd)
    ok = add_icon() if hwnd else False
    _dbg('run_tray: add_icon ok=%s' % ok)
    if ok:
        nid = state['nid']
        nid.uFlags = NIF_INFO
        nid.szInfoTitle = '码头·清夜 本地版'
        nid.szInfo = ('本地服务已启动，存档写入 ' + STATE['label'] + '。右键托盘图标：打开游戏 / 打开存档目录 / 退出。')
        nid.dwInfoFlags = NIIF_INFO
        try:
            shell32.Shell_NotifyIconW(NIM_MODIFY, ctypes.byref(nid))
        except Exception:
            pass

    _dbg('run_tray: entering message loop (balloon sent)')
    msg = MSG()
    while user32.GetMessageW(ctypes.byref(msg), None, 0, 0) > 0:
        _dbg('run_tray: msg 0x%x' % (msg.message & 0xFFFFFFFF))
        user32.TranslateMessage(ctypes.byref(msg))
        user32.DispatchMessageW(ctypes.byref(msg))

    # 退出：停服务、收尾
    try:
        srv.shutdown()
        srv.server_close()
    except Exception:
        pass
    return 0 if ok else 3


# ------------------------------------------------------------------ main
def main(argv=None):
    opts = parse_args(list(sys.argv[1:] if argv is None else argv))
    web = pick_web_dir(opts['web_dir'])
    if not os.path.isfile(os.path.join(web, 'index.html')):
        fatal('找不到网页文件：\n' + web + '\n\n请重新运行安装程序，或把 web 文件夹放回 CleanNight.exe 同目录。')
        return 1
    data_dir = pick_data_dir(opts['data_dir'])
    STATE['web_dir'] = web
    STATE['data_dir'] = data_dir
    STATE['save_path'] = os.path.join(data_dir, 'save.json')
    STATE['label'] = make_label(data_dir)

    base = opts['port'] if opts['port'] else DEFAULT_PORT
    ports = [base] if opts['port'] else list(range(base, base + PORT_TRIES))
    _dbg('main: data=%s label=%s' % (data_dir, STATE['label']))

    # 单实例：已经在跑 → 打开它的地址后退出（--port 指定端口时跳过，便于并存做隔离测试）
    if not opts['port'] and acquire_single():
        p = read_runtime_port() or DEFAULT_PORT
        if not opts['no_open']:
            try:
                webbrowser.open('http://127.0.0.1:%d/' % p)
            except Exception:
                pass
        return 0

    srv = None
    for p in ports:
        try:
            srv = Server(('127.0.0.1', p), Handler)
            STATE['port'] = p
            break
        except OSError:
            srv = None
            continue
    if srv is None:
        msg = '本地端口被占用（%d ~ %d），无法启动本地服务。' % (ports[0], ports[-1])
        if opts['no_tray']:
            sys.stderr.write(msg + '\n')
        else:
            fatal(msg)
        return 2

    STATE['started'] = int(time.time())
    url = 'http://127.0.0.1:%d/' % STATE['port']
    write_runtime(STATE['port'])
    _dbg('bound port %d, starting serve thread' % STATE['port'])
    th = threading.Thread(target=srv.serve_forever, kwargs={'poll_interval': 0.2}, daemon=True)
    th.start()

    if not opts['no_open']:
        def _open():
            time.sleep(0.15)
            try:
                webbrowser.open(url)
            except Exception:
                pass
        threading.Thread(target=_open, daemon=True).start()

    if opts['no_tray']:
        try:
            while True:
                time.sleep(3600)
        except KeyboardInterrupt:
            pass
        try:
            srv.shutdown()
            srv.server_close()
        except Exception:
            pass
        clear_runtime()
        return 0

    _dbg('entering run_tray')
    rc = run_tray(srv, url, data_dir)
    _dbg('run_tray returned %s' % rc)
    clear_runtime()
    return rc


if __name__ == '__main__':
    try:
        sys.exit(main())
    except SystemExit:
        raise
    except Exception:
        import traceback
        _dbg('FATAL ' + traceback.format_exc())
        raise
