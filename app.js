
const $ = (s) => document.querySelector(s),
  grid = $("section"),
  empty = $(".empty"),
  form = $("form"),
  player = $("#player"),
  video = $("#player iframe"),
  addLink = $("#addLink"),
  tabs = [...document.querySelectorAll("nav button")];
let items = [],
  type = "";
const names = (v) => [v.instructor1, v.instructor2].filter(Boolean);
const meta = (v) =>
  [
    names(v).join(" & "),
    v.length,
    v.date.split("-").reverse().join("-"),
    v.size == null ? null : v.size + " MB",
  ]
    .filter(Boolean)
    .join(" · ");
function render() {
  const q = $("#search").value.trim().toLowerCase(),
    teacher = $("#teacher").value,
    day = $("#day").value;
  const list = items.filter(
    (v) =>
      (!type || type === v.type) &&
      (!teacher || names(v).includes(teacher)) &&
      (!day || day === v.date) &&
      (v.title + " " + names(v).join(" ")).toLowerCase().includes(q),
  );
  list.sort(
    (a, b) =>
      [
        b.date.localeCompare(a.date),
        a.date.localeCompare(b.date),
        b.size - a.size,
        (a.size ?? Infinity) - (b.size ?? Infinity),
        a.instructor1.localeCompare(b.instructor1),
      ][$("#sort").selectedIndex],
  );
  $("#count").textContent =
    list.length + " video" + (list.length === 1 ? "" : "s");
  empty.hidden = !!list.length;
  $(".empty h2").textContent = items.length
    ? "No matching videos"
    : "Your library is empty";
  $(".empty p").textContent = items.length
    ? "Try another date or instructor."
    : "Add your first Kizomba move or dance demo.";
  $(".empty button").textContent = items.length
    ? "Clear filters"
    : "＋ Add video";
  grid.replaceChildren(
    ...list.map((v) => {
      const card = $("template").content.firstElementChild.cloneNode(true);
      card.querySelector(".accent").textContent = v.type;
      card.querySelector("strong").textContent = v.title;
      card.querySelector("small:last-child").textContent = meta(v);
      const img = card.querySelector("img");
      img.onload = () => img.parentElement.style.setProperty("--poster", 'url("' + img.src + '")');
      img.onerror = () => {
        if (img.src === v.thumbnail) img.hidden = true;
        else img.src = v.thumbnail;
      };
      img.src = "./thumbs/" + v.id + ".jpg";
      card.querySelector(".duration").textContent = v.length || "";
      const download = card.querySelector(".download");
      download.href = v.download;
      download.setAttribute("aria-label", "Download " + v.title);
      card.querySelector(".watch").onclick = () => {
        $("#player .download").href = v.download;
        $("#player h2").textContent = v.title;
        $("#player p").textContent = meta(v);
        video.src = v.preview;
        $("#player a:not(.download)").href = v.preview.replace("/preview", "/view");
        player.showModal();
      };
      return card;
    }),
  );
}
async function load() {
  try {
    const response = await fetch("videos.json");
    const data = await response.json();
    if (!response.ok) {
      $("#count").textContent = data;
      return;
    }
    catalogue = data;
    items = data.videos.map(cardData);
    for (const select of [
      $("#teacher"),
      form.elements.instructor1,
      form.elements.instructor2,
    ]) {
      select.length = 1;
      for (const name of data.instructors)
        select.add(new Option(name, name));
    }
    render();
  } catch {
    $("#count").textContent = "Unable to load videos. Please reload.";
  }
}
tabs.forEach(
  (tab, i) =>
    (tab.onclick = () => {
      type = i ? tab.textContent : "";
      tabs.forEach((t) =>
        t.setAttribute("aria-pressed", String(t === tab)),
      );
      render();
    }),
);
$(".row").oninput = render;
$("#reset").onclick = () => {
  $("#search").value = $("#teacher").value = $("#day").value = "";
  $("#sort").selectedIndex = 0;
  tabs[0].click();
};
$("#add").onclick = () => addLink.showModal();
$(".empty button").onclick = () =>
  $(items.length ? "#reset" : "#add").click();
for (const d of [addLink, player])
  d.querySelector("button").onclick = () => d.close();
player.onclose = () => {
  video.removeAttribute("src");
};
form.onsubmit = (e) => {
  e.preventDefault();
  const entry = Object.fromEntries(new FormData(form));
  entry.size = entry.size ? Number(entry.size) : null;
  entry.title = entry.title.trim() || entry.type;
  try {
    const card = cardData(entry);
    if (items.some(v => v.preview.split("?")[0] === card.preview.split("?")[0])) {
      $("#error").textContent = "This video already exists.";
      return;
    }
    catalogue.videos.push(entry);
    items.push(card);
  } catch {
    $("#error").textContent = "Enter a Google Drive video sharing link.";
    return;
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([JSON.stringify(catalogue, null, 2)], {type:"application/json"}));
  link.download = "videos.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  form.reset();
  addLink.close();
  $("#error").textContent = "";
  $("#reset").click();
};

let catalogue;
function cardData(v) {
  const url = new URL(v.link);
  const parts = url.pathname.split("/").filter(Boolean);
  const id = ["open","uc"].includes(parts[0]) ? url.searchParams.get("id")
    : parts[0] === "file" && parts.includes("d") ? parts[parts.indexOf("d")+1] : "";
  if (url.origin !== "https://drive.google.com" || !id || !/^[a-zA-Z0-9_-]+$/.test(id)) throw Error();
  const preview = new URL("https://drive.google.com/file/d/" + id + "/preview");
  if (url.searchParams.has("resourcekey")) preview.searchParams.set("resourcekey", url.searchParams.get("resourcekey"));
  const params = new URLSearchParams(preview.search);
  params.set("id", id);
  return {...v, id, title:v.title || v.type, preview:preview.href,
    thumbnail:"https://drive.google.com/thumbnail?" + params + "&sz=w640",
    download:"https://drive.google.com/uc?export=download&" + params
  };
}
load();
