<script>
  import { onMount } from "svelte";
  import Button from "./ui/Button.svelte";
  import Switch from "./ui/Switch.svelte";
  import About from "./About.svelte";
  import { edges } from "./ui/edges.js";

  export let prefs, close, saveBeforeUpdate;
  let installing = false;
  const sections = { Editor: "type", Drawing: "pen", About: "info" };
  const shortcuts = {
    Editor: [
      ["New note", "Ctrl + N"],
      ["Save note", "Ctrl + S"],
      ["Find notes", "Ctrl + F"],
      ["Toggle notes", "Ctrl + B"],
    ],
    Drawing: [
      ["Undo ink", "Ctrl + Z"],
      ["Redo ink", "Ctrl + Y"],
      ["Return to typing", "Esc"],
    ],
  };
  let dialog,
    panel,
    section = "Editor";
  onMount(() => dialog.showModal());
</script>

<dialog
  bind:this={dialog}
  on:close={close}
  on:cancel={(event) => installing && event.preventDefault()}
  aria-label="Settings"
>
  <div class="settings">
    <nav aria-label="Settings sections">
      <h2>Options</h2>
      {#each Object.entries(sections) as [item, icon]}
        <Button
          {icon}
          disabled={installing}
          active={item === section}
          on:click={() => {
            section = item;
            panel.scrollTop = 0;
          }}
        >
          {item}
        </Button>
      {/each}
    </nav>
    <div class="close">
      <Button
        icon="close"
        title="Close settings"
        disabled={installing}
        on:click={() => dialog.close()}
      />
    </div>
    <section class="scroll" bind:this={panel} use:edges aria-label={section}>
      {#key section}
        <div class="group">
          {#if section === "Editor"}
            <div class="setting">
              <div>
                Page zoom
                <p>The page scales down to fit narrow windows.</p>
              </div>
              <select aria-label="Page zoom" bind:value={prefs.zoom}>
                {#each [90, 100, 115, 130] as value}
                  <option {value}>{value}%</option>
                {/each}
              </select>
            </div>
            <div class="setting">
              <div>
                Save as you type
                <p>Save changes automatically as you edit.</p>
              </div>
              <Switch label="Save as you type" bind:checked={prefs.auto} />
            </div>
          {:else if section === "About"}
            <About {saveBeforeUpdate} bind:installing />
          {:else}
            <div class="setting">
              <div>
                Pen thickness
                <p>Set the width of new strokes.</p>
              </div>
              <select aria-label="Pen thickness" bind:value={prefs.width}>
                {#each [2, 4, 7] as value}
                  <option {value}>{value} px</option>
                {/each}
              </select>
            </div>
            <div class="setting">
              <div>
                Ink colour
                <p>Choose a colour for new strokes.</p>
              </div>
              <div class="colours">
                {#each ["#ffbe72", "#f5f4f1", "#89c5ff", "#90d8b1"] as value, i}
                  <Button
                    title={["Amber", "White", "Blue", "Mint"][i]}
                    active={prefs.color === value}
                    on:click={() => (prefs.color = value)}
                  >
                    <span style:background={value}></span>
                  </Button>
                {/each}
              </div>
            </div>
          {/if}
        </div>
        {#if shortcuts[section]}
          <h3>Keyboard shortcuts</h3>
          <div class="group">
            {#each shortcuts[section] as [action, keys]}
              <div class="setting">{action}<kbd>{keys}</kbd></div>
            {/each}
          </div>
        {/if}
      {/key}
    </section>
  </div>
</dialog>

<style>
  dialog {
    width: min(900px, 94vw);
    height: min(600px, 90vh);
    padding: 0;
    background: var(--layer);
    border: 1px solid var(--hover);
    --accent: #99b5f5;
  }
  .settings {
    display: grid;
    grid-template-columns: 25% 1fr;
    grid-template-rows: 1fr;
    height: 100%;
  }
  nav {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 32px 12px;
    border-right: 1px solid var(--hover);
    --active: var(--hover);
    --accent: var(--text);
  }
  nav h2 {
    margin: 0 12px;
    color: var(--muted);
    font-size: 12px;
    font-weight: 550;
  }
  nav :global(button) {
    font-size: 14px;
    border-radius: var(--small);
  }
  nav :global(svg) {
    color: var(--muted);
  }
  .close {
    position: absolute;
    top: 4px;
    right: 8px;
    z-index: 1;
  }
  section {
    padding: 44px clamp(24px, 4vw, 56px);
  }
  .group {
    background: color-mix(in srgb, var(--base), var(--text) 4%);
    border-radius: var(--radius);
    padding: 4px 16px;
    animation: appear var(--motion);
  }
  .setting {
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: center;
    gap: 16px;
    padding: 12px 0;
    font-size: 14px;
  }
  .setting + .setting {
    border-top: 1px solid var(--hover);
  }
  p {
    color: var(--muted);
    font-size: 13px;
    margin: 4px 0 0;
  }
  h3 {
    margin: 28px 16px 16px;
    font-size: 15px;
    font-weight: 600;
  }
  kbd,
  select {
    background: var(--hover);
    color: var(--text);
    font:
      13px "DM Sans Variable",
      sans-serif;
    border-radius: var(--small);
    padding: 4px 8px;
  }
  kbd {
    color: var(--soft);
  }
  select {
    width: 88px;
    height: 32px;
    border: none;
    border-right: 8px solid transparent;
    cursor: pointer;
    outline-color: var(--accent);
  }
  .colours {
    display: flex;
    --active: var(--hover);
  }
  .colours :global(button) {
    padding: 0 8px;
  }
  span {
    width: 16px;
    height: 16px;
    border-radius: 50%;
  }
  .colours :global(.selected span) {
    outline: 1px solid var(--text);
    outline-offset: 2px;
  }
</style>
