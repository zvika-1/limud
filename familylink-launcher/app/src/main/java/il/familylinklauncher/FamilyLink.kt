package il.familylinklauncher

import android.content.Context
import android.content.Intent
import android.net.Uri

object FamilyLink {
    private const val PARENT_APP = "com.google.android.apps.kids.familylinkhelper"

    /** פותח את אפליקציית Family Link להורה; אם אינה מותקנת - פותח את דף ההתקנה. */
    fun open(context: Context) {
        val launch = context.packageManager.getLaunchIntentForPackage(PARENT_APP)
        val intent = launch ?: Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=$PARENT_APP"))
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        try {
            context.startActivity(intent)
        } catch (e: Exception) {
            context.startActivity(
                Intent(Intent.ACTION_VIEW, Uri.parse("https://families.google.com/familylink/"))
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            )
        }
    }
}
