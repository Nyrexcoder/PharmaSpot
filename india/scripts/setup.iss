#ifndef ProductVersion
 #define ProductVersion "2.6.1"
#endif
[Setup]
AppId={{950B1071-8E5A-4DDD-96D9-972344112701}
AppName=Pharma One
AppVersion={#ProductVersion}
AppPublisher=Eway tech international pvt. ltd
DefaultDirName={autopf}\PharmaOne
DefaultGroupName=Pharma One
PrivilegesRequired=admin
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=..\release
OutputBaseFilename=PharmaOne-Setup-{#ProductVersion}-x64
Compression=zip/6
SolidCompression=no
WizardStyle=modern
DisableProgramGroupPage=yes
UninstallDisplayIcon={app}\resources\app\public\branding\pharma-one.ico
CloseApplications=yes
SetupLogging=yes
SetupIconFile=..\public\branding\pharma-one.ico
[Files]
Source: "..\release\PharmaOne-{#ProductVersion}-win32-x64\app\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
[InstallDelete]
Type: files; Name: "{app}\PharmaSpotIndia.exe"
Type: files; Name: "{commondesktop}\PharmaSpot India.lnk"
Type: files; Name: "{commonprograms}\PharmaSpot India\PharmaSpot India.lnk"
[Dirs]
Name: "{commonappdata}\PharmaSpotIndia\Licensing"; Permissions: users-modify; Flags: uninsneveruninstall
[Icons]
Name: "{group}\Pharma One"; Filename: "{app}\PharmaOne.exe"; IconFilename: "{app}\resources\app\public\branding\pharma-one.ico"
Name: "{commondesktop}\Pharma One"; Filename: "{app}\PharmaOne.exe"; IconFilename: "{app}\resources\app\public\branding\pharma-one.ico"; Tasks: desktopicon
[Tasks]
Name: desktopicon; Description: "Create a desktop shortcut"; Flags: checkedonce
[Run]
Filename: "{app}\PharmaOne.exe"; Description: "Open Pharma One"; Flags: nowait postinstall skipifsilent runasoriginaluser
[Code]
type
  TSystemFileTime = record
    Low: Cardinal;
    High: Cardinal;
  end;
procedure GetSystemTimeAsFileTime(var FileTime: TSystemFileTime);
  external 'GetSystemTimeAsFileTime@kernel32.dll stdcall';
procedure CurStepChanged(CurStep: TSetupStep);
var
  Existing: String;
  FileTime: TSystemFileTime;
  Milliseconds: Int64;
begin
  if CurStep = ssPostInstall then begin
    if not RegQueryStringValue(HKLM64, 'SOFTWARE\PharmaSpotIndia', 'TrialStartedAt', Existing) then begin
      GetSystemTimeAsFileTime(FileTime);
      Milliseconds := (Int64(FileTime.High) * 4294967296 + FileTime.Low) div 10000 - 11644473600000;
      if not RegWriteStringValue(HKLM64, 'SOFTWARE\PharmaSpotIndia', 'TrialStartedAt', IntToStr(Milliseconds)) then
        RaiseException('Unable to initialize the machine trial. Run Setup as administrator.');
    end;
  end;
end;
