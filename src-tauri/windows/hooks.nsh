; Pasos extra del instalador de Edumi (Tauri NSIS).
; Problema: Windows guarda una caché de íconos y los accesos directos viejos (escritorio, barra de tareas)
; pueden seguir mostrando el ícono anterior aunque el programa ya sea nuevo.
; Qué hace: vuelve a crear los accesos directos de Edumi que existan, apuntando a esta instalación
; con el ícono del ejecutable, y refresca la caché de íconos. Corre también en las actualizaciones automáticas.

!macro NSIS_HOOK_POSTINSTALL
  IfFileExists "$DESKTOP\Edumi.lnk" 0 +2
    CreateShortcut "$DESKTOP\Edumi.lnk" "$INSTDIR\edumi.exe" "" "$INSTDIR\edumi.exe" 0
  IfFileExists "$SMPROGRAMS\Edumi.lnk" 0 +2
    CreateShortcut "$SMPROGRAMS\Edumi.lnk" "$INSTDIR\edumi.exe" "" "$INSTDIR\edumi.exe" 0
  ; Accesos directos anclados a la barra de tareas (Windows 10 y 11).
  IfFileExists "$APPDATA\Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar\Edumi.lnk" 0 +2
    CreateShortcut "$APPDATA\Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar\Edumi.lnk" "$INSTDIR\edumi.exe" "" "$INSTDIR\edumi.exe" 0
  ; Accesos directos de la versión anterior (nombre viejo «Classroom OS», mismo programa y mismos datos):
  ; se reemplazan por los de Edumi, que apuntan al ejecutable nuevo.
  IfFileExists "$SMPROGRAMS\Classroom OS.lnk" 0 +3
    Delete "$SMPROGRAMS\Classroom OS.lnk"
    CreateShortcut "$SMPROGRAMS\Edumi.lnk" "$INSTDIR\edumi.exe" "" "$INSTDIR\edumi.exe" 0
  IfFileExists "$DESKTOP\Classroom OS.lnk" 0 +3
    Delete "$DESKTOP\Classroom OS.lnk"
    CreateShortcut "$DESKTOP\Edumi.lnk" "$INSTDIR\edumi.exe" "" "$INSTDIR\edumi.exe" 0
  IfFileExists "$APPDATA\Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar\Classroom OS.lnk" 0 +3
    Delete "$APPDATA\Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar\Classroom OS.lnk"
    CreateShortcut "$APPDATA\Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar\Edumi.lnk" "$INSTDIR\edumi.exe" "" "$INSTDIR\edumi.exe" 0
  ExecWait '"$SYSDIR\ie4uinit.exe" -show'
!macroend
