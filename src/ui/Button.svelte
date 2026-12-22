<script>
  import Icon from "./Icon.svelte";
  export let icon = "",
    title = "",
    kind = "",
    disabled = false,
    active = false,
    size = 18;
</script>

<button
  {title}
  aria-label={title || undefined}
  class={kind}
  class:icon={!$$slots.default}
  class:selected={active}
  {disabled}
  on:click
  on:contextmenu
>
  {#if icon}<Icon name={icon} {size} />{/if}<slot />
</button>
