#ifndef AppVersion
  #define AppVersion "0.1.0"
#endif
[Setup]
AppId={{6C1B7E52-3A1D-4F55-9C0B-PHONELINK0001}
AppName=PhoneLink
AppVersion={#AppVersion}
DefaultDirName={autopf}\PhoneLink
DefaultGroupName=PhoneLink
OutputDir=..\dist-installer
OutputBaseFilename=PhoneLink-Setup
Compression=lzma2
SolidCompression=yes
ArchitecturesInstallIn64BitMode=x64compatible
PrivilegesRequiredOverridesAllowed=dialog
UninstallDisplayIcon={app}\PhoneLink.exe

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"

[Files]
Source: "..\dist\PhoneLink\*"; DestDir: "{app}"; Flags: recursesubdirs ignoreversion

[Icons]
Name: "{group}\PhoneLink"; Filename: "{app}\PhoneLink.exe"
Name: "{autodesktop}\PhoneLink"; Filename: "{app}\PhoneLink.exe"; Tasks: desktopicon

[Run]
Filename: "{app}\PhoneLink.exe"; Description: "הפעל את PhoneLink"; Flags: nowait postinstall skipifsilent
