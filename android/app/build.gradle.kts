import java.util.Properties

plugins { id("com.android.application") }

val signing = Properties().apply {
    val f = rootProject.file("keystore.properties")
    if (f.exists()) f.reader(Charsets.UTF_8).use { load(it) }
}

// -Psito=URL: app di prova separata (".prova") che apre un altro sito e consente http verso il PC.
val sitoProva = (findProperty("sito") as String?)?.takeIf { it.isNotBlank() }
val sito = sitoProva ?: "https://niningrrrt.github.io/tronometro/"

android {
    namespace = "com.dfhproductions.tronometro"
    compileSdk = 36
    buildToolsVersion = "36.1.0"

    defaultConfig {
        applicationId = "com.dfhproductions.tronometro"
        minSdk = 26
        targetSdk = 36
        versionCode = 2
        versionName = "2.0"
        androidResources.localeFilters += "it"
        buildConfigField("String", "SITE", "\"" + sito.replace("\\", "\\\\").replace("\"", "\\\"") + "\"")
        buildConfigField("boolean", "PROVA", (sitoProva != null).toString())
        manifestPlaceholders["rete"] = if (sitoProva != null) "@xml/rete_prova" else "@xml/rete"
        if (sitoProva != null) applicationIdSuffix = ".prova"
    }
    if (sitoProva != null) sourceSets.getByName("main").res.directories += "src/prova/res"

    signingConfigs {
        if (signing.containsKey("storeFile")) create("release") {
            storeFile = rootProject.file(signing.getProperty("storeFile"))
            storePassword = signing.getProperty("storePassword")
            keyAlias = signing.getProperty("keyAlias")
            keyPassword = signing.getProperty("keyPassword")
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            signingConfig = signingConfigs.findByName("release") // senza chiave l'APK esce non firmato, mai con quella di prova
        }
    }

    buildFeatures { buildConfig = true }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    packaging { resources.excludes += setOf("META-INF/**", "kotlin/**", "DebugProbesKt.bin") }
    dependenciesInfo { includeInApk = false; includeInBundle = false }
    lint { checkReleaseBuilds = false }
}
