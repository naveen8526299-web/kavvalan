pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "KAAVAL"

include(
    ":app",
    ":core",
    ":domain",
    ":security",
    ":data",
    ":feature-home",
    ":feature-scan",
    ":feature-share",
    ":feature-analysis",
    ":feature-history",
    ":feature-family",
    ":feature-settings",
    ":feature-trustscan"
)
