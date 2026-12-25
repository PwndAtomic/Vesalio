; Custom NSIS hooks for Vesalio (included by electron-builder).
; User data lives in %LOCALAPPDATA%\Vesalio (settings, progress, cache, logs).

; Runs at the end of installation: offer an optional desktop shortcut.
!macro customInstall
  IfSilent osa_skip_shortcut
  MessageBox MB_YESNO|MB_ICONQUESTION "Bureaubladsnelkoppeling maken? / Create a desktop shortcut?" IDNO osa_skip_shortcut
  CreateShortCut "$DESKTOP\${SHORTCUT_NAME}.lnk" "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
  osa_skip_shortcut:
!macroend

; Runs during uninstall: ask whether to keep or delete progress, settings and cache.
!macro customUnInstall
  Delete "$DESKTOP\${SHORTCUT_NAME}.lnk"
  IfSilent osa_keep_data
  MessageBox MB_YESNO|MB_ICONQUESTION "Wilt u ook uw voortgang, instellingen en cache verwijderen?$\r$\nJa = alles verwijderen, Nee = bewaren.$\r$\n$\r$\nAlso delete your progress, settings and cache?$\r$\nYes = delete everything, No = keep." IDNO osa_keep_data
  RMDir /r "$LOCALAPPDATA\Vesalio"
  osa_keep_data:
!macroend
