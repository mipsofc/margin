<script>
  import { onMount, onDestroy } from "svelte";
  import { getVersion } from "@tauri-apps/api/app";
  import { isTauri } from "@tauri-apps/api/core";
  import { check } from "@tauri-apps/plugin-updater";
  import Button from "./ui/Button.svelte";

  export let saveBeforeUpdate, installing;
  const desktop = isTauri();
  let version = "",
    update,
    checking = false,
    disposed = false;
  let status = desktop
    ? "Check for a newer version of Margin."
    : "Updates are available in the Windows app.";

  onMount(async () => {
    if (desktop) version = await getVersion();
  });
  onDestroy(() => {
    disposed = true;
    update?.close();
  });

  async function checkForUpdates() {
    checking = true;
    status = "Checking for updates…";
    try {
      const result = await check({ timeout: 15000 });
      if (disposed) return result?.close();
      update = result;
      status = update
        ? `Version ${update.version} is available. Margin will save your notes and restart.`
        : "Margin is up to date.";
    } catch {
      status = "Couldn’t reach a valid update feed. Try again later.";
    } finally {
      checking = false;
    }
  }

  async function install() {
    installing = true;
    status = "Saving notes…";
    try {
      if (!(await saveBeforeUpdate())) {
        status =
          "Couldn’t save your notes. Installation paused. Check your notes and try again.";
        return;
      }
      let total,
        received = 0;
      status = "Downloading update…";
      await update.downloadAndInstall(
        ({ event, data }) => {
          if (event === "Started") total = data.contentLength;
          if (event === "Progress" && total) {
            received += data.chunkLength;
            status = `Downloading update… ${Math.floor((received / total) * 100)}%`;
          }
          if (event === "Finished")
            status = "Verifying update before installation…";
        },
        { timeout: 120000, restartAfterInstall: true },
      );
    } catch {
      status =
        "Couldn’t download, verify or install the update. Check again later.";
      const previous = update;
      update = null;
      await previous.close();
    } finally {
      installing = false;
    }
  }
</script>

<div class="product">
  <h2>Margin</h2>
  <p>
    {desktop ? (version ? `Version ${version}` : "Windows") : "Browser preview"}
  </p>
</div>
<div class="updates">
  <div>
    Updates
    <p role="status">{status}</p>
  </div>
  <Button
    kind="primary"
    disabled={!desktop || checking || installing}
    on:click={update ? install : checkForUpdates}
  >
    {installing
      ? "Updating…"
      : update
        ? "Install and restart"
        : checking
          ? "Checking…"
          : "Check for updates"}
  </Button>
</div>

<style>
  .product,
  .updates {
    padding: 16px 0;
  }
  .updates {
    border-top: 1px solid var(--hover);
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 16px;
    font-size: 14px;
  }
  .updates div {
    flex: 1 1 180px;
  }
  p {
    color: var(--soft);
    font-size: 13px;
    margin: 4px 0 0;
  }
  .updates :global(button) {
    font-size: 13px;
  }
</style>
