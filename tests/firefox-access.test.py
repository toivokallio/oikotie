"""A real Firefox loses Oikotie's site access, gets it back, and signs in.

Firefox drops an extension's access to its sites when a temporarily loaded copy
is removed, and users can switch it off. Oikotie must notice, ask for it back
with one press, and then run Nova up to the school's login page.

  npm run build && FIREFOX_PATH=/path/to/firefox npm run test:firefox

Needs only Python's standard library and a normal Firefox (live sites, no login).
"""
import json, os, shutil, socket, subprocess, sys, tempfile, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ADDON = '@sanomapro-kampus-auto-login'
SCHOOL = {'schoolName': 'Otaniemen lukio', 'adfsDomain': 'sts.edu.espoo.fi', 'schoolSupported': True}
failed = False


class Firefox:
    """The few Marionette commands this needs."""

    def __init__(self):
        with socket.socket() as probe:
            probe.bind(('127.0.0.1', 0))
            port = probe.getsockname()[1]
        self.profile = tempfile.mkdtemp(prefix='oikotie-ff-')
        with open(f'{self.profile}/user.js', 'w') as prefs:
            prefs.write(f'user_pref("marionette.port", {port});\n'
                        'user_pref("browser.tabs.closeWindowWithLastTab", false);\n'
                        'user_pref("app.update.enabled", false);\n')
        env = {**os.environ, 'HOME': self.profile, 'MOZ_REMOTE_ALLOW_SYSTEM_ACCESS': '1'}
        self.process = subprocess.Popen(
            [os.environ['FIREFOX_PATH'], '--headless', '--marionette', '--no-remote', '--profile', self.profile],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, env=env)
        for _ in range(60):
            try:
                self.socket = socket.create_connection(('127.0.0.1', port), 40)
                break
            except OSError:
                time.sleep(0.5)
        self.stream = self.socket.makefile('rb')
        self.count = 0
        self.read()
        self.send('WebDriver:NewSession')

    def read(self):
        size = b''
        while (char := self.stream.read(1)) != b':':
            size += char
        return json.loads(self.stream.read(int(size)))

    def send(self, command, **params):
        self.count += 1
        body = json.dumps([0, self.count, command, params]).encode()
        self.socket.sendall(str(len(body)).encode() + b':' + body)
        _, _, error, result = self.read()
        if error:
            raise RuntimeError(f"{command}: {error['message'][:200]}")
        return result

    def load(self):
        self.send('Addon:Install', path=f'{ROOT}/dist/firefox', temporary=True)
        time.sleep(2)

    def browser(self, script):
        """Runs in the browser itself, with `ext` as Oikotie."""
        self.send('Marionette:SetContext', value='chrome')
        try:
            return self.send('WebDriver:ExecuteAsyncScript', newSandbox=True, args=[], script=(
                'const done = arguments[arguments.length - 1];'
                f'const ext = WebExtensionPolicy.getByID("{ADDON}")?.extension;'
                f'(async () => {{ {script} }})().then(done, (e) => done("ERROR " + e));'))['value']
        finally:
            self.send('Marionette:SetContext', value='content')

    def page(self, script):
        return self.send('WebDriver:ExecuteScript', script=script, args=[])['value']

    def click(self, selector):
        found = self.send('WebDriver:FindElement', using='css selector', value=selector)['value']
        self.send('WebDriver:ElementClick', id=next(iter(found.values())))

    def close(self):
        self.process.terminate()
        self.process.wait(20)
        shutil.rmtree(self.profile, ignore_errors=True)


def check(name, ok, detail=''):
    global failed
    failed = failed or not ok
    print('ok  ' if ok else 'FAIL', name, '' if ok else detail, flush=True)


ACCESS = 'return ext.allowedOrigins.patterns.filter((p) => p.pattern.startsWith("https")).length'
BADGE = '''const { ExtensionParent } = ChromeUtils.importESModule("resource://gre/modules/ExtensionParent.sys.mjs");
    return ExtensionParent.apiManager.global.browserActionFor(ext).action.getProperty(null, "badgeText")'''
REMOVE = f'''const {{ AddonManager }} = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
    await (await AddonManager.getAddonByID("{ADDON}")).uninstall()'''
ALLOW = '''const prompt = Services.wm.getMostRecentWindow("navigator:browser").PopupNotifications.panel.firstElementChild;
    if (!prompt) return false; prompt.button.click(); return true'''

BAR = '''const label = document.querySelector("#oikotie-autologin-overlay")?.shadowRoot?.querySelector(".active .label");
    return [location.href, label && label.textContent]'''

TABS = 'return [...Services.wm.getMostRecentWindow("navigator:browser").gBrowser.browsers].map((b) => b.currentURI.spec)'

firefox = Firefox()
try:
    firefox.send('WebDriver:NewWindow', type='tab')
    firefox.load()
    sites = firefox.browser(ACCESS)
    check('a fresh install may run on the login sites', sites == 8, sites)
    tabs = firefox.browser(TABS)
    check('a fresh install opens the settings page', any('/ui/setup.html' in t for t in tabs), tabs)

    # Loading it a second time after a removal is where Firefox forgets.
    firefox.load()
    firefox.browser(REMOVE)
    time.sleep(1)
    firefox.load()
    if firefox.browser(ACCESS):
        # A Firefox that remembers: take the access away by hand.
        firefox.browser('''const { ExtensionPermissions } = ChromeUtils.importESModule("resource://gre/modules/ExtensionPermissions.sys.mjs");
            await ExtensionPermissions.remove(ext.id, { permissions: [], origins: ext.manifest.host_permissions }, ext)''')
        time.sleep(1)
    check('access is gone', firefox.browser(ACCESS) == 0, firefox.browser(ACCESS))
    check('the toolbar icon is marked', firefox.browser(BADGE) == '!', firefox.browser(BADGE))

    # Oikotie's own tabs closed with the removed copy; work in a fresh one.
    firefox.send('WebDriver:SwitchToWindow', handle=firefox.send('WebDriver:GetWindowHandles')[0])
    tab = firefox.send('WebDriver:NewWindow', type='tab', focus=True)['handle']
    firefox.send('WebDriver:SwitchToWindow', handle=tab)
    base = 'moz-extension://' + firefox.browser('return ext.uuid')
    firefox.send('WebDriver:Navigate', url=f'{base}/ui/setup.html')
    firefox.page(f'window.browser.storage.sync.set({json.dumps(SCHOOL)})')
    time.sleep(0.5)
    firefox.send('WebDriver:Navigate', url=f'{base}/ui/popup.html')
    time.sleep(1)
    check('the popup asks for permission', firefox.page('return document.getElementById("accessState").offsetHeight > 0'))
    firefox.click('#allowAccess')
    time.sleep(1)
    check('Firefox shows its question', firefox.browser(ALLOW))
    time.sleep(2)
    sites = firefox.browser(ACCESS)
    check('access is back, the school\'s page included', sites == 9, sites)
    check('the mark is gone', firefox.browser(BADGE) == '')
    check('the popup is back to normal', firefox.page('return document.getElementById("readyState").offsetHeight > 0'))

    firefox.send('WebDriver:Navigate', url='https://nova.otava.fi/')
    url, seen = '', []
    for _ in range(200):
        time.sleep(0.1)
        try:
            url, step = firefox.page(BAR) or ('', None)
        except RuntimeError:
            continue  # between two pages
        if step and seen[-1:] != [step]:
            seen.append(step)
        if SCHOOL['adfsDomain'] in url:
            break
    check('Nova goes on to the school\'s login page', SCHOOL['adfsDomain'] in url, url.split('?')[0])
    route = ['Nova', 'MPASSid', 'Koulu']
    check('the bar only moves forward', seen and seen == sorted(set(seen), key=route.index), seen)
    time.sleep(1)
    check('Oikotie runs there too', firefox.page('return !!document.querySelector("[id^=oikotie]")'))
finally:
    firefox.close()
sys.exit(failed)
