; XenSonar Desktop — Windows installer (Inno Setup 6). Built by .github/workflows/desktop.yml:
;   iscc /DAppVersion=0.1.0 /DSourceExe=<path>\XenSonar.exe /DOutDir=<dir> xensonar.iss
#ifndef AppVersion
  #define AppVersion "0.1.0"
#endif
#ifndef SourceExe
  #define SourceExe "..\..\build\XenSonarDesktop_artefacts\Release\XenSonar.exe"
#endif
#ifndef OutDir
  #define OutDir "."
#endif

[Setup]
AppId={{6B0B6C55-3C9E-4E0F-9D3A-58E1A3C2D7A1}
AppName=XenSonar
AppVersion={#AppVersion}
AppPublisher=XenSonar
DefaultDirName={autopf}\XenSonar
DefaultGroupName=XenSonar
DisableProgramGroupPage=yes
PrivilegesRequiredOverridesAllowed=dialog
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir={#OutDir}
OutputBaseFilename=XenSonar-Desktop-Windows-Setup
Compression=lzma2/max
SolidCompression=yes
WizardStyle=modern
UninstallDisplayIcon={app}\XenSonar.exe

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"

[Files]
Source: "{#SourceExe}"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{group}\XenSonar"; Filename: "{app}\XenSonar.exe"
Name: "{autodesktop}\XenSonar"; Filename: "{app}\XenSonar.exe"; Tasks: desktopicon

[Run]
Filename: "{app}\XenSonar.exe"; Description: "{cm:LaunchProgram,XenSonar}"; Flags: nowait postinstall skipifsilent
