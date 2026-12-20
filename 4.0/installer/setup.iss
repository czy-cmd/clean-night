; 码头·清夜 4.0 本地版安装程序（Inno Setup 6）
; 安装内容 = CleanNight.exe（托盘 + 本地 HTTP 服务）+ web\（游戏网页）+ app.ico + 使用说明.txt
; 安装后由 CleanNight.exe 拉起本地服务挂网页，存档写入 {app}\data\save.json
#define MyAppName "码头·清夜"
#define MyAppVersion "4.0 r.c. 2"
#define MyAppVerNum "4.0.2.0"
#define MyAppPublisher "czy"
#define MyAppURL "https://czy-cmd.github.io/clean-night/4.0/"
#define MyAppExeName "CleanNight.exe"
#define MyAppIcon "app.ico"

[Setup]
AppId={{B7C4E2A1-5D3F-4A8E-9C61-2F0D8B7E6A55}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppVerName={#MyAppName} {#MyAppVersion}
AppPublisher={#MyAppPublisher}
AppPublisherURL={#MyAppURL}
AppSupportURL={#MyAppURL}
AppUpdatesURL={#MyAppURL}
DefaultDirName={localappdata}\Programs\CleanNight
DefaultGroupName={#MyAppName}
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
OutputDir=dist
OutputBaseFilename=CleanNight-Setup
SetupIconFile={#MyAppIcon}
UninstallDisplayIcon={app}\{#MyAppIcon}
UninstallDisplayName={#MyAppName}
Compression=lzma2/max
SolidCompression=yes
WizardStyle=modern
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0
ShowLanguageDialog=no
VersionInfoVersion={#MyAppVerNum}
VersionInfoProductName={#MyAppName}
VersionInfoCompany={#MyAppPublisher}
VersionInfoDescription=码头·清夜 4.0 本地版安装程序
VersionInfoProductTextVersion={#MyAppVersion}

[Languages]
Name: "chinesesimplified"; MessagesFile: "ChineseSimplified.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: checkedonce

[Files]
Source: "app\CleanNight.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "app\web\*"; DestDir: "{app}\web"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "app\app.ico"; DestDir: "{app}"; Flags: ignoreversion
Source: "使用说明.txt"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{group}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; IconFilename: "{app}\{#MyAppIcon}"; WorkingDir: "{app}"; Comment: "启动码头·清夜 本地版（托盘常驻，自动打开游戏）"
Name: "{group}\在线预览（GitHub Pages）"; Filename: "{#MyAppURL}"
Name: "{group}\使用说明"; Filename: "{app}\使用说明.txt"
Name: "{group}\卸载 {#MyAppName}"; Filename: "{uninstallexe}"
Name: "{autodesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; IconFilename: "{app}\{#MyAppIcon}"; WorkingDir: "{app}"; Comment: "启动码头·清夜 本地版"; Tasks: desktopicon

[Run]
Filename: "{app}\{#MyAppExeName}"; Description: "{cm:LaunchProgram,码头·清夜}"; Flags: nowait postinstall skipifsilent

[UninstallRun]
Filename: "{sys}\taskkill.exe"; Parameters: "/F /IM CleanNight.exe"; Flags: runhidden; RunOnceId: "KillTray"

[Code]
function InitializeSetup(): Boolean;
var
  ResultCode: Integer;
begin
  // 升级 / 重装：先结束正在运行的本地版（托盘 + 本地服务）
  Exec(ExpandConstant('{sys}\taskkill.exe'), '/F /IM CleanNight.exe', '', SW_HIDE, ewWaitUntilTerminated, ResultCode);
  Result := True;
end;

procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
var
  DataDir: String;
begin
  if CurUninstallStep = usPostUninstall then
  begin
    DataDir := ExpandConstant('{app}\data');
    if DirExists(DataDir) then
    begin
      if UninstallSilent then
      begin
        // 静默卸载：默认保留存档（data 文件夹不删）
      end
      else if MsgBox('是否同时删除本地版存档？' + #13#10 + DataDir + #13#10 + #13#10 +
                     '选「否」保留 data 文件夹（重新安装后可继续使用）；选「是」一并删除。',
                     mbConfirmation, MB_YESNO or MB_DEFBUTTON2) = IDYES then
      begin
        DelTree(DataDir, True, True, True);
      end;
    end;
    if not DirExists(DataDir) then
      RemoveDir(ExpandConstant('{app}'));
  end;
end;
