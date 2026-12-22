export function edges(node) {
  function update() {
    node.style.setProperty("--top", node.scrollTop > 1 ? "16px" : "0px");
    node.style.setProperty(
      "--bottom",
      node.scrollHeight - node.clientHeight - node.scrollTop > 1
        ? "16px"
        : "0px",
    );
  }
  const observer = new ResizeObserver(update);
  observer.observe(node);
  const mutations = new MutationObserver(update);
  mutations.observe(node, {
    childList: true,
    subtree: true,
    characterData: true,
  });
  node.addEventListener("scroll", update);
  return {
    destroy() {
      observer.disconnect();
      mutations.disconnect();
      node.removeEventListener("scroll", update);
    },
  };
}
