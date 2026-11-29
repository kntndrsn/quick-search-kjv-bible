package com.kntndrsn.quicksearchkjvbible

import android.content.res.Configuration
import android.graphics.Color
import android.os.Build
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertEquals
import org.junit.Test

class LaunchThemeTest {
    @Test
    fun splashAndWindowUseSystemPaletteBeforeTheActivityStarts() {
        val app = InstrumentationRegistry.getInstrumentation().targetContext
        val palettes = mapOf(
            Configuration.UI_MODE_NIGHT_NO to Color.rgb(250, 248, 245),
            Configuration.UI_MODE_NIGHT_YES to Color.rgb(18, 19, 22)
        )
        for ((mode, background) in palettes) {
            val config = Configuration(app.resources.configuration).apply {
                uiMode = (uiMode and Configuration.UI_MODE_NIGHT_MASK.inv()) or mode
            }
            val resources = app.createConfigurationContext(config).resources
            fun assertBackground(style: Int, attr: Int) {
                val theme = resources.newTheme().apply { applyStyle(style, true) }
                val colors = theme.obtainStyledAttributes(intArrayOf(attr))
                try {
                    assertEquals(background, colors.getColor(0, Color.TRANSPARENT))
                } finally {
                    colors.recycle()
                }
            }
            val splash = R.style.Theme_BibleQuickSearchKJV_Starting
            assertBackground(splash, androidx.core.splashscreen.R.attr.windowSplashScreenBackground)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                assertBackground(splash, android.R.attr.windowSplashScreenBackground)
            }
            assertBackground(R.style.Theme_BibleQuickSearchKJV, android.R.attr.windowBackground)
        }
    }
}
