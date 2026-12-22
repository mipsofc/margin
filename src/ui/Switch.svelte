<script>
  export let checked, label;
</script>

<button
  type="button"
  role="switch"
  aria-label={label}
  aria-checked={checked}
  on:click={() => (checked = !checked)}
></button>

<style>
  button {
    width: 40px;
    height: 20px;
    padding: 2px;
    justify-content: flex-start;
    background: var(--dim);
    border-radius: 12px;
  }
  button:hover:enabled {
    background: var(--dim);
    filter: brightness(1.12);
  }
  button[aria-checked="true"],
  button[aria-checked="true"]:hover:enabled {
    background: var(--accent);
  }
  button::before {
    content: "";
    width: 20px;
    height: 16px;
    background: white;
    border-radius: 10px;
    transition: transform var(--motion);
  }
  button[aria-checked="true"]::before {
    transform: translateX(16px);
  }
  button:focus-visible {
    outline-offset: 3px;
  }
</style>
