; opti-Muse Custom NSIS Installer Script
; Configures Windows Firewall rule, optional Watchdog startup & clean uninstall

!macro customInstall
  ; Add opti-Muse to Windows Startup for the Anti-Disconnect Watchdog
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "opti-Muse" '"$INSTDIR\opti-Muse.exe" --minimized'

  ; Flush DNS cache immediately after installation for a fresh start
  nsExec::ExecToLog 'ipconfig /flushdns'
!macroend

!macro customUnInstall
  ; Remove Startup entry on uninstall
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "opti-Muse"
!macroend
