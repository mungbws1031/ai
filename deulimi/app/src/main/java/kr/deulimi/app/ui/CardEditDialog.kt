package kr.deulimi.app.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.FilterChip
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kr.deulimi.core.CardCategory

/** 카드 글과 분류를 고치는 창. 글이 비어 있으면 저장할 수 없다. */
@Composable
fun CardEditDialog(
    title: String,
    initialText: String,
    initialCategory: CardCategory,
    onSave: (String, CardCategory) -> Unit,
    showCategory: Boolean = true,
    onDismiss: () -> Unit,
) {
    var text by remember { mutableStateOf(initialText) }
    var category by remember { mutableStateOf(initialCategory) }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(title, fontSize = 26.sp) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                OutlinedTextField(
                    value = text,
                    onValueChange = { text = it },
                    textStyle = TextStyle(fontSize = 24.sp, color = InkColor),
                    label = { Text("카드에 쓸 말", fontSize = 18.sp) },
                    modifier = Modifier.fillMaxWidth(),
                )
                if (showCategory) Text("분류", fontSize = 20.sp)
                if (showCategory) Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    CardCategory.entries.chunked(2).forEach { row ->
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            row.forEach { c ->
                                FilterChip(
                                    selected = category == c,
                                    onClick = { category = c },
                                    label = { Text(c.label, fontSize = 20.sp, modifier = Modifier.padding(vertical = 10.dp)) },
                                    modifier = Modifier.heightIn(min = 64.dp),
                                )
                            }
                        }
                    }
                }
            }
        },
        confirmButton = {
            TextButton(
                onClick = { onSave(text.trim(), category) },
                enabled = text.isNotBlank(),
                modifier = Modifier.heightIn(min = 64.dp),
            ) { Text("저장", fontSize = 22.sp) }
        },
        dismissButton = {
            TextButton(onClick = onDismiss, modifier = Modifier.heightIn(min = 64.dp)) { Text("취소", fontSize = 22.sp) }
        },
    )
}
