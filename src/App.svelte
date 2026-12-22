<script>
  import { onMount, tick } from "svelte";
  import { fade } from "svelte/transition";
  import { win, load, blank, welcome, persist } from "./storage";
  import Button from "./ui/Button.svelte";
  import Icon from "./ui/Icon.svelte";
  import { edges } from "./ui/edges";
  import Ink from "./Ink.svelte";
  import Preferences from "./Preferences.svelte";

  let prefs = {
    auto: true,
    zoom: 100,
    width: 2,
    color: "#ffbe72",
    sidebar: true,
    ...JSON.parse(localStorage.prefs || "{}"),
  };
  let notes = [],
    note,
    search = "",
    mode = "type",
    menu,
    settings = false,
    confirm,
    target,
    error = "",
    ready = false;
  let title,
    body,
    filter,
    viewport,
    ink,
      inkHeight = 0,
    canUndo,
    canRedo,
    available = 800,
    dirty = new Set(),
    saving = new Set(),
    versions = new Map();
  $: localStorage.prefs = JSON.stringify(prefs);
  $: if (prefs.auto && ready) flushOnEnable(prefs.auto);
  $: results = notes.filter((n) =>
    (n.title + " " + n.body).toLowerCase().includes(search.toLowerCase()),
  );
  $: scale = Math.min(prefs.zoom / 100, Math.max(0.55, (available - 64) / 708));
  $: count = note?.body.trim().split(/\s+/).filter(Boolean).length || 0;
  const date = (t) =>
    new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  function changed() {
    note.time = Date.now();
    notes = [note, ...notes.filter((n) => n.id !== note.id)];
    dirty.add(note.id);
    dirty = dirty;
    if (prefs.auto) save(note);
    else versions.set(note.id, (versions.get(note.id) || 0) + 1);
  }
  async function save(n) {
    const rev = (versions.get(n.id) || 0) + 1;
    versions.set(n.id, rev);
    saving.add(n.id);
    saving = saving;
    try {
      await persist(n);
      if (versions.get(n.id) === rev) {
        dirty.delete(n.id);
        dirty = dirty;
        error = "";
      }
    } catch (e) {
      error = "Could not save. " + e;
      dirty.add(n.id);
      dirty = dirty;
    } finally {
      if (versions.get(n.id) === rev || !prefs.auto) {
        saving.delete(n.id);
        saving = saving;
      }
    }
  }
  async function flushOnEnable() {
    await Promise.all(notes.filter((n) => dirty.has(n.id)).map(save));
  }
  async function saveBeforeUpdate() {
    await flushOnEnable();
    return dirty.size === 0;
  }
  async function open(n, focus = false) {
    note = n;
    localStorage.current = n.id;
    mode = "type";
    menu = null;
    await tick();
    viewport.scrollTop = 0;
    if (focus) {
      title.focus();
      title.select();
    }
  }
  function create(n = blank()) {
    search = "";
    open(n, true);
    changed();
  }
  function actions(e, n) {
    e.preventDefault();
    e.stopPropagation();
    menu = {
      n,
      x: Math.min(e.clientX, innerWidth - 184),
      y: Math.min(e.clientY, innerHeight - 170),
    };
  }
  async function ask(n) {
    menu = null;
    target = n;
    await tick();
    confirm.showModal();
  }
  async function remove() {
    try {
      await persist(target, true);
    } catch (e) {
      error = String(e);
      return;
    }
    dirty.delete(target.id);
    dirty = dirty;
    notes = notes.filter((n) => n.id !== target.id);
    if (note.id === target.id) {
      if (notes.length) open(notes[0]);
      else create();
    }
    confirm.close();
  }
  async function key(e) {
    if (settings || confirm?.open) return;
    const k = e.key.toLowerCase();
    if (k === "escape") {
      if (menu) menu = null;
      else mode = "type";
      return;
    }
    if (!e.ctrlKey) return;
    if (["n", "s", "b", ",", "f"].includes(k)) e.preventDefault();
    if (!note) return;
    if (k === "n") create();
    if (k === "s") await save(note);
    if (k === "b") prefs.sidebar = !prefs.sidebar;
    if (k === ",") settings = true;
    if (k === "f") {
      prefs.sidebar = true;
      await tick();
      filter.focus();
      filter.select();
    }
    if (mode !== "type" && ["z", "y"].includes(k)) {
      e.preventDefault();
      ink.history(k === "y" || e.shiftKey);
    }
  }
  async function closing(e) {
    e.preventDefault();
    await flushOnEnable();
    if (!dirty.size) win.destroy();
  }
  onMount(async () => {
    if (win) await win.onCloseRequested(closing);
    try {
      notes = await load();
      if (!notes.length) {
        notes = [welcome()];
        await save(notes[0]);
      }
      open(notes.find((n) => n.id === localStorage.current) || notes[0]);
      ready = true;
    } catch (e) {
      error = "Could not load notes. " + e;
    }
  });
</script>

<svelte:window
  on:keydown={key}
  on:click={() => (menu = null)}
  on:contextmenu={(e) => {
    if (!e.target.matches("textarea,input")) e.preventDefault();
  }}
/>
<header data-tauri-drag-region>
  <img src="/mark.svg" alt="" width="22" /><strong>Margin</strong>
  <div class="drag" data-tauri-drag-region></div>
  <Button
    icon="min"
    title="Minimize"
    size={14}
    on:click={() => win?.minimize()}
  />
  <Button
    icon="max"
    title="Maximize or restore"
    size={14}
    on:click={() => win?.toggleMaximize()}
  />
  <Button icon="close" title="Close" size={16} on:click={() => win?.close()} />
</header>
{#if error}<div class="error" role="alert">{error}</div>{/if}
{#if note}
  <div class="layout" class:hide={!prefs.sidebar}>
    <aside inert={!prefs.sidebar}>
      <section>
        <div class="row">
          <h2>Notes</h2>
          <Button
            icon="plus"
            title="New note (Ctrl+N)"
            kind="primary"
            on:click={() => create()}
          />
        </div>
        <label class="field">
          <Icon name="search" size={16} /><input
            placeholder="Search notes"
            aria-label="Search notes"
            bind:this={filter}
            bind:value={search}
          />
        </label>
      </section>
      <div class="scroll list" use:edges>
        {#each results as n (n.id)}
          <button
            class="item"
            class:current={note.id === n.id}
            on:click={() => open(n)}
            on:contextmenu={(e) => actions(e, n)}
          >
            <Icon name="note" size={17} /><span>
              <b>
                {n.title || "Untitled"}{dirty.has(n.id) && !saving.has(n.id)
                  ? " •"
                  : ""}
              </b><small>
                {date(n.time)}　{n.body.trim() ||
                  (n.ink.length ? "Drawing" : "")}
              </small>
            </span>
          </button>
        {:else}<p>No matching notes</p>{/each}
      </div>
      <div class="bottom">
        <Button icon="gear" on:click={() => (settings = true)}>Settings</Button>
      </div>
    </aside>
    <main>
      <div class="toolbar">
        <Button
          icon="sidebar"
          title="Toggle notes (Ctrl+B)"
          on:click={() => (prefs.sidebar = !prefs.sidebar)}
        />
        {#if !prefs.sidebar}<Button
            icon="plus"
            title="New note (Ctrl+N)"
            on:click={() => create()}
          />{/if}
        <div class="tools">
          {#each ["type", "pen", "erase"] as tool, i}
            <Button
              icon={tool}
              title={["Type", "Draw", "Erase stroke"][i]}
              active={mode === tool}
              on:click={() => {
                mode = tool;
                body.blur();
              }}
            />
          {/each}
        </div>
        {#if mode !== "type"}
          <div class="tools" transition:fade={{ duration: 150 }}>
            <Button
              icon="undo"
              title="Undo ink"
              disabled={!canUndo}
              on:click={() => ink.history(false)}
            />
            <Button
              icon="redo"
              title="Redo ink"
              disabled={!canRedo}
              on:click={() => ink.history(true)}
            />
          </div>
        {/if}
        <div class="spacer"></div>
        <Button icon="save" title="Save (Ctrl+S)" on:click={() => save(note)} />
        <Button
          icon="more"
          title="Note actions"
          on:click={(e) => actions(e, note)}
        />
      </div>
      <div
        class="scroll viewport"
        use:edges
        bind:this={viewport}
        bind:clientWidth={available}
      >
        {#key note.id}
          <article style:zoom={scale} in:fade={{ duration: 160 }}>
            <input
              class="title"
              placeholder="Untitled"
              aria-label="Note title"
              bind:this={title}
              bind:value={note.title}
              on:input={() => tick().then(changed)}
              on:keydown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  body.focus();
                }
              }}
            />
            <div class="paper" style:--ink-height={inkHeight + "px"}>
              <textarea
                spellcheck="false"
                placeholder={mode === "type" ? "Start writing…" : ""}
                aria-label="Note text"
                bind:this={body}
                bind:value={note.body}
                on:input={() => tick().then(changed)}
                readonly={mode !== "type"}></textarea>
              <Ink
                bind:this={ink}
                bind:inkHeight
                bind:note
                {mode}
                width={prefs.width}
                color={prefs.color}
                change={changed}
                bind:canUndo
                bind:canRedo
              />
            </div>
          </article>
        {/key}
      </div>
      <footer>
        <span>{count} {count === 1 ? "word" : "words"}</span>
        <div class="spacer"></div>
        {#if saving.has(note.id)}Saving…{:else if dirty.has(note.id)}Unsaved{:else}<Icon
            name="check"
            size={15}
          /> Saved{/if}
        {#if !prefs.sidebar}<Button
            icon="gear"
            title="Settings"
            on:click={() => (settings = true)}
          />{/if}
      </footer>
    </main>
  </div>
{/if}
{#if menu}
  <div
    class="menu"
    style:left={menu.x + "px"}
    style:top={menu.y + "px"}
    transition:fade={{ duration: 120 }}
  >
    <Button icon="note" on:click={() => open(menu.n)}>Open</Button>
    <Button icon="pen" on:click={() => open(menu.n, true)}>Rename</Button>
    <Button
      icon="plus"
      on:click={() =>
        create({
          ...structuredClone(menu.n),
          id: crypto.randomUUID(),
          title: (menu.n.title || "Untitled") + " copy",
        })}
    >
      Duplicate
    </Button>
    <Button kind="danger" icon="trash" on:click={() => ask(menu.n)}>
      Delete
    </Button>
  </div>
{/if}
<dialog bind:this={confirm} on:close={() => (target = null)}>
  <h2>Delete note?</h2>
  <p>
    “{target?.title || "Untitled"}” and its drawings will be permanently
    deleted.
  </p>
  <div class="end">
    <Button on:click={() => confirm.close()}>Cancel</Button><Button
      kind="danger"
      on:click={remove}
    >
      Delete
    </Button>
  </div>
</dialog>
{#if settings}<Preferences bind:prefs {saveBeforeUpdate} close={() => (settings = false)} />{/if}
