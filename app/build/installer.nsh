!ifndef BUILD_UNINSTALLER
  Caption "Чекушка Меллстрой"

  !macro customInit
    ${IfNot} ${Silent}
    ${AndIfNot} ${isUpdated}
      InitPluginsDir
      File /oname=$PLUGINSDIR\chekushka.bmp "${BUILD_RESOURCES_DIR}\splash.bmp"
      AdvSplash::show 1700 220 320 -1 "$PLUGINSDIR\chekushka"
      Pop $0
    ${EndIf}
  !macroend
!endif
