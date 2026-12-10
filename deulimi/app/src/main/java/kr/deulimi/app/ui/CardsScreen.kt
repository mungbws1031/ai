package kr.deulimi.app.ui

import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.horizontalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.launch
import kr.deulimi.app.data.SettingsRepo
import kr.deulimi.core.Card
import kr.deulimi.core.CardCategory
import kr.deulimi.core.CardCodec
import kr.deulimi.core.added
import kr.deulimi.core.removed
import kr.deulimi.core.updated
import java.util.UUID

private sealed interface Editing {
    data object Quick : Editing            // 직접 쓰기
    data object New : Editing              // 카드 추가
    data class Edit(val card: Card) : Editing
}

/** 필담 카드 화면: 분류 탭 + 2열 큰 카드. 변경은 바로 저장한다. */
@OptIn(ExperimentalFoundationApi::class)
@Composable
fun CardsScreen(settings: SettingsRepo) {
    val json by settings.cardsJson.collectAsState(initial = null)
    val cards = remember(json) { CardCodec.decode(json) }
    val scope = rememberCoroutineScope()
    var tab by remember { mutableStateOf<CardCategory?>(null) }
    var shown by remember { mutableStateOf<String?>(null) }
    var menuFor by remember { mutableStateOf<Card?>(null) }
    var editing by remember { mutableStateOf<Editing?>(null) }
    var confirmDelete by remember { mutableStateOf<Card?>(null) }

    fun save(list: List<Card>) { scope.launch { settings.setCardsJson(CardCodec.encode(list)) } }

    val visible = cards.filteredBy(tab)

    Box(Modifier.fillMaxSize()) {
        LazyVerticalGrid(
            columns = GridCells.Fixed(2),
            modifier = Modifier.fillMaxSize().padding(horizontal = 12.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            item(span = { GridItemSpan(2) }) {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp), modifier = Modifier.padding(top = 12.dp)) {
                    BigButton("✏️ 직접 쓰기", onClick = { editing = Editing.Quick }, modifier = Modifier.fillMaxWidth())
                    Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        TabChip("전체", tab == null) { tab = null }
                        CardCategory.entries.forEach { c -> TabChip(c.label, tab == c) { tab = c } }
                    }
                    if (visible.isEmpty()) {
                        Text(
                            "카드가 없어요. 아래의 '+ 카드 추가'를 눌러 만들어 보세요",
                            fontSize = 22.sp, color = InkColor, textAlign = TextAlign.Center,
                            modifier = Modifier.fillMaxWidth().padding(vertical = 24.dp),
                        )
                    }
                }
            }
            items(visible, key = { it.id }) { card ->
                Box(
                    Modifier
                        .fillMaxWidth()
                        .heightIn(min = 120.dp)
                        .clip(RoundedCornerShape(16.dp))
                        .background(PrimaryColor)
                        .combinedClickable(onClick = { shown = card.text }, onLongClick = { menuFor = card })
                        .padding(12.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(card.text, fontSize = 26.sp, fontWeight = FontWeight.Bold, color = PaperColor, textAlign = TextAlign.Center)
                }
            }
            item(span = { GridItemSpan(2) }) {
                BigButton("+ 카드 추가", onClick = { editing = Editing.New }, modifier = Modifier.fillMaxWidth().padding(bottom = 16.dp))
            }
        }

        shown?.let { CardFullScreen(it, onClose = { shown = null }) }
    }

    menuFor?.let { card ->
        AlertDialog(
            onDismissRequest = { menuFor = null },
            title = { Text(card.text, fontSize = 22.sp, maxLines = 2) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    MenuItem("수정") { editing = Editing.Edit(card); menuFor = null }
                    MenuItem("삭제") { confirmDelete = card; menuFor = null }
                    MenuItem("위로") { save(cards.movedInView(card.id, -1, tab)); menuFor = null }
                    MenuItem("아래로") { save(cards.movedInView(card.id, 1, tab)); menuFor = null }
                }
            },
            confirmButton = {},
            dismissButton = { TextButton(onClick = { menuFor = null }, modifier = Modifier.heightIn(min = 64.dp)) { Text("닫기", fontSize = 22.sp) } },
        )
    }

    confirmDelete?.let { card ->
        AlertDialog(
            onDismissRequest = { confirmDelete = null },
            title = { Text("이 카드를 지울까요?", fontSize = 24.sp) },
            text = { Text(card.text, fontSize = 22.sp) },
            confirmButton = {
                TextButton(onClick = { save(cards.removed(card.id)); confirmDelete = null }, modifier = Modifier.heightIn(min = 64.dp)) { Text("지우기", fontSize = 22.sp) }
            },
            dismissButton = {
                TextButton(onClick = { confirmDelete = null }, modifier = Modifier.heightIn(min = 64.dp)) { Text("취소", fontSize = 22.sp) }
            },
        )
    }

    editing?.let { e ->
        val startCat = tab ?: CardCategory.DAILY
        CardEditDialog(
            title = when (e) { Editing.Quick -> "직접 쓰기"; Editing.New -> "카드 추가"; is Editing.Edit -> "카드 수정" },
            initialText = (e as? Editing.Edit)?.card?.text ?: "",
            initialCategory = (e as? Editing.Edit)?.card?.category ?: startCat,
            onSave = { text, cat ->
                when (e) {
                    Editing.Quick -> shown = text           // 저장 없이 바로 전체 화면
                    Editing.New -> save(cards.added(text, cat, UUID.randomUUID().toString()))
                    is Editing.Edit -> save(cards.updated(e.card.id, text, cat))
                }
                editing = null
            },
            showCategory = e != Editing.Quick,
            onDismiss = { editing = null },
        )
    }
}

@Composable
private fun TabChip(label: String, selected: Boolean, onClick: () -> Unit) {
    FilterChip(
        selected = selected,
        onClick = onClick,
        label = { Text(label, fontSize = 20.sp, modifier = Modifier.padding(vertical = 12.dp)) },
        modifier = Modifier.heightIn(min = 64.dp),
    )
}

@Composable
private fun MenuItem(label: String, onClick: () -> Unit) {
    TextButton(onClick = onClick, modifier = Modifier.fillMaxWidth().heightIn(min = 64.dp)) {
        Text(label, fontSize = 24.sp, modifier = Modifier.fillMaxWidth(), textAlign = TextAlign.Start)
    }
}
