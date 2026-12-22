// 미리 그린 페이지의 작은 기능: 할 일 체크(이 브라우저에 주차별 저장), 주소 복사. 데이터는 HTML에 이미 들어 있습니다.
for (const list of document.querySelectorAll(".checks")) {
  const key = `todo:${list.dataset.cat}:${list.dataset.week}`;
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(key) || "{}"); } catch {}
  const boxes = [...list.querySelectorAll("input[type=checkbox]")];
  const note = document.createElement("p");
  note.className = "hint done-note";
  list.after(note);
  const update = () => { const n = boxes.filter((b) => b.checked).length; note.textContent = `이번 주 ${boxes.length}개 중 ${n}개 완료${n === boxes.length && n ? " — 다음 주 월요일 새 성적표에서 변화를 확인하세요." : ""}`; };
  for (const b of boxes) {
    b.checked = !!saved[b.dataset.id];
    b.addEventListener("change", () => { saved[b.dataset.id] = b.checked; try { localStorage.setItem(key, JSON.stringify(saved)); } catch {} update(); });
  }
  update();
}
for (const btn of document.querySelectorAll("[data-copy]")) {
  btn.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(btn.dataset.copy); btn.textContent = "주소를 복사했어요"; }
    catch { prompt("이 주소를 복사하세요", btn.dataset.copy); }
  });
}
