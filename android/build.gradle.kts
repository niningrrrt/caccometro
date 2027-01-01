plugins { id("com.android.application") version "9.5.3" apply false }

// Windows non regge percorsi oltre 260 caratteri: se la cartella e' gia' lunga si compila in quella temporanea.
if (rootDir.path.length > 100) allprojects {
    layout.buildDirectory.set(File(System.getProperty("java.io.tmpdir"), "tronometro-build/$name"))
}
