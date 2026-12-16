package il.familylinklauncher

import android.app.Activity
import android.os.Bundle

/** מסך שקוף שנפתח מהגאדג'ט, פותח את Family Link ונסגר. */
class OpenActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        FamilyLink.open(this)
        finish()
    }
}
