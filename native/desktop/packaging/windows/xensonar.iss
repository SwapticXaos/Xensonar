; XenSonar Desktop — Windows installer (Inno Setup 6). Built by .github/workflows/desktop.yml:
;   iscc /DAppVersion=0.1.0 /DSourceExe=<path>\XenSonar.exe /DOutDir=<dir> [/DWebView2Boot=<path>\MicrosoftEdgeWebview2Setup.exe] xensonar.iss
; With WebView2Boot, the installer also installs Microsoft's WebView2 runtime when the PC lacks it (Windows 11 ships it;
; some Windows 10 installations do not), so the user never has to fetch anything by hand.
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
PrivilegesRequired=lowest
PrivilegesRequiredOverridesAllowed=dialog
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir={#OutDir}
OutputBaseFilename=XenSonar-Desktop-Windows-Setup
Compression=lzma2/max
SolidCompression=yes
WizardStyle=modern
LicenseFile=..\..\..\..\LICENSE.md
UninstallDisplayIcon={app}\XenSonar.exe

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"

[Files]
Source: "{#SourceExe}"; DestDir: "{app}"; Flags: ignoreversion
#ifdef WebView2Boot
Source: "{#WebView2Boot}"; DestDir: "{tmp}"; Flags: deleteafterinstall; Check: NeedsWebView2
#endif

[Icons]
Name: "{group}\XenSonar"; Filename: "{app}\XenSonar.exe"
Name: "{autodesktop}\XenSonar"; Filename: "{app}\XenSonar.exe"; Tasks: desktopicon

[Run]
#ifdef WebView2Boot
Filename: "{tmp}\MicrosoftEdgeWebview2Setup.exe"; Parameters: "/silent /install"; StatusMsg: "Installing the Microsoft WebView2 component..."; Check: NeedsWebView2; Flags: waituntilterminated
#endif
Filename: "{app}\XenSonar.exe"; Description: "{cm:LaunchProgram,XenSonar}"; Flags: nowait postinstall skipifsilent

[Code]
const WebView2Key = 'Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}';

function HasVersion(Root: Integer; Key: String): Boolean;
var V: String;
begin
  Result := RegQueryStringValue(Root, Key, 'pv', V) and (V <> '') and (V <> '0.0.0.0');
end;

function NeedsWebView2: Boolean;
begin
  Result := not (HasVersion(HKLM, 'SOFTWARE\WOW6432Node\' + WebView2Key) or HasVersion(HKLM, 'SOFTWARE\' + WebView2Key)
              or HasVersion(HKCU, 'Software\' + WebView2Key));
end;
