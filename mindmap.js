// Interactive Mindmap Application
class Mindmap {
  constructor() {
    this.nodes = [];
    this.selectedNode = null;
    this.draggingNode = null;
    this.dragOffset = { x: 0, y: 0 };
    this.nextId = 1;
    this.contextMenuNode = null;
    this.editingNodeId = null;
    this.containerWidth = 0;
    this.containerHeight = 0;
    this.searchQuery = "";
    this.selectedColor = "gray";
    this.autoColorByHierarchy = false;
    this.levelColorPalette = ["gray", "blue", "green", "purple", "red", "orange"];
    this.zoom = 1;
    this.minZoom = 0.4;
    this.maxZoom = 2.2;
    this.isPanning = false;
    this.panStart = { x: 0, y: 0 };
    this.panScrollStart = { left: 0, top: 0 };

    this.initializeElements();
    this.attachEventListeners();
    this.createRootNode();
    this.render();
  }

  initializeElements() {
    this.canvas = document.getElementById("mindmapCanvas");
    this.svg = document.getElementById("connectionsSvg");
    this.contextMenu = document.getElementById("contextMenu");
    this.nodeModal = document.getElementById("nodeModal");
    this.confirmModal = document.getElementById("confirmModal");
    this.nodeInput = document.getElementById("nodeInput");
    this.nodeDescription = document.getElementById("nodeDescription");
    this.modalTitle = document.getElementById("modalTitle");
    this.fileInput = document.getElementById("fileInput");
    this.autoColorToggle = document.getElementById("autoColorToggle");

    this.updateCanvasDimensions();
  }

  updateCanvasDimensions() {
    const wrapper = document.querySelector(".canvas-wrapper");
    this.containerWidth = wrapper.clientWidth;
    this.containerHeight = wrapper.clientHeight;
  }

  updateSVGDimensions() {
    // Calculate max bounds in canvas coordinate space.
    // SVG is anchored at (0,0), so we should not subtract min bounds unless we also offset the SVG origin.
    let maxX = -Infinity,
      maxY = -Infinity;

    this.nodes.forEach((node) => {
      if (this.shouldRenderNode(node)) {
        maxX = Math.max(maxX, node.x + 200); // Node width ~200px
        maxY = Math.max(maxY, node.y + 100); // Approx node height
      }
    });

    // Set fallback dimensions
    if (!isFinite(maxX)) maxX = this.containerWidth;
    if (!isFinite(maxY)) maxY = this.containerHeight;

    // Add padding and keep SVG large enough to cover all node coordinates
    const padding = 50;
    const width = Math.max((maxX + padding) * this.zoom, this.containerWidth);
    const height = Math.max((maxY + padding) * this.zoom, this.containerHeight);

    // Set SVG size to match content
    this.svg.setAttribute("width", width);
    this.svg.setAttribute("height", height);
  }

  attachEventListeners() {
    // Button events
    document
      .getElementById("addNodeBtn")
      .addEventListener("click", () => this.addRootNode());
    document
      .getElementById("autoAlignBtn")
      .addEventListener("click", () => this.autoAlignHierarchy());
    document
      .getElementById("saveBtn")
      .addEventListener("click", () => this.saveToJSON());
    document
      .getElementById("loadBtn")
      .addEventListener("click", () => this.fileInput.click());
    this.fileInput.addEventListener("change", (e) => this.loadFromJSON(e));
    this.autoColorToggle.addEventListener("change", (e) =>
      this.handleAutoColorToggle(e.target.checked),
    );

    // Modal events
    document
      .getElementById("saveNodeBtn")
      .addEventListener("click", () => this.saveNodeEdit());
    document
      .getElementById("cancelBtn")
      .addEventListener("click", () => this.closeModal());
    document
      .querySelector(".close-btn")
      .addEventListener("click", () => this.closeModal());
    document
      .getElementById("confirmDelete")
      .addEventListener("click", () => this.deleteConfirmed());
    document
      .getElementById("cancelDelete")
      .addEventListener("click", () => this.closeConfirmModal());

    // Search events
    document
      .getElementById("searchInput")
      .addEventListener("input", (e) => this.handleSearch(e.target.value));

    // Color picker events
    document.querySelectorAll(".color-btn").forEach((btn) => {
      btn.addEventListener("click", (e) =>
        this.selectColor(e.target.dataset.color),
      );
    });

    // Window events
    window.addEventListener("click", (e) => this.handleWindowClick(e));
    window.addEventListener("resize", () => this.handleResize());
    this.canvas.addEventListener("wheel", (e) => this.handleCanvasWheel(e), {
      passive: false,
    });
    this.canvas.addEventListener("mousedown", (e) => this.handleCanvasMouseDown(e));

    // Keyboard events
    document.addEventListener("keydown", (e) => this.handleKeyboard(e));
  }

  createRootNode() {
    const rootNode = {
      id: this.nextId++,
      text: "Central Idea",
      description: "Start by editing this node",
      parentId: null,
      children: [],
      x: 50,
      y: Math.max(50, this.containerHeight / 2 - 30),
      isRoot: true,
      collapsed: false,
      color: "gray",
    };
    this.nodes.push(rootNode);
  }

  handleSearch(query) {
    this.searchQuery = query.toLowerCase();
    this.render();
  }

  selectColor(color) {
    this.selectedColor = color;
    // Update button UI to show selection
    document.querySelectorAll(".color-btn").forEach((btn) => {
      btn.classList.remove("selected");
      if (btn.dataset.color === color) {
        btn.classList.add("selected");
      }
    });
  }

  handleAutoColorToggle(enabled) {
    this.autoColorByHierarchy = enabled;
    this.render();
  }

  getNodeDepth(node) {
    let depth = 0;
    let current = node;
    const visited = new Set();
    while (current && current.parentId) {
      if (visited.has(current.id)) break;
      visited.add(current.id);
      const parent = this.findNodeById(current.parentId);
      if (!parent) break;
      depth += 1;
      current = parent;
    }
    return depth;
  }

  getEffectiveNodeColor(node) {
    if (!this.autoColorByHierarchy) return node.color || "gray";
    const depth = this.getNodeDepth(node);
    if (depth === 0) return this.levelColorPalette[0];
    const branchColors = this.levelColorPalette.slice(1);
    return branchColors[(depth - 1) % branchColors.length];
  }

  enableInlineEdit(textDiv, node) {
    const originalText = node.text;
    const input = document.createElement("input");
    input.type = "text";
    input.value = originalText;
    input.className = "inline-edit";

    textDiv.innerHTML = "";
    textDiv.appendChild(input);
    input.focus();
    input.select();

    const saveEdit = () => {
      const newText = input.value.trim();
      if (newText && newText !== originalText) {
        node.text = newText;
        this.render();
      } else {
        textDiv.textContent = originalText;
      }
    };

    input.addEventListener("blur", saveEdit);
    input.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.key === "Enter") {
        saveEdit();
      } else if (e.key === "Escape") {
        textDiv.textContent = originalText;
      }
    });
  }

  addRootNode() {
    const newNode = {
      id: this.nextId++,
      text: "New Branch",
      description: "",
      parentId: null,
      children: [],
      x: 50,
      y: Math.random() * (this.containerHeight - 60),
      isRoot: true,
      collapsed: false,
      color: "gray",
    };
    this.nodes.push(newNode);
    this.render();
  }

  addChildNode(parentId) {
    const parent = this.findNodeById(parentId);
    if (!parent) return;

    const childNode = {
      id: this.nextId++,
      text: "New Node",
      description: "",
      parentId: parentId,
      children: [],
      x: parent.x + 280,
      y: parent.y + 80 + parent.children.length * 90,
      isRoot: false,
      collapsed: false,
      color: "gray",
    };

    parent.children.push(childNode.id);
    this.nodes.push(childNode);
    this.render();

    // Automatically open edit modal for new node
    this.openEditModal(childNode.id, true);
  }

  clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  getCanvasPoint(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (this.canvas.scrollLeft + clientX - rect.left) / this.zoom,
      y: (this.canvas.scrollTop + clientY - rect.top) / this.zoom,
    };
  }

  handleCanvasWheel(e) {
    // Scroll wheel zooms the full map, centered at cursor.
    e.preventDefault();

    const rect = this.canvas.getBoundingClientRect();
    const cursorX = e.clientX - rect.left;
    const cursorY = e.clientY - rect.top;
    const oldZoom = this.zoom;
    const zoomFactor = Math.exp(-e.deltaY * 0.0015);
    const newZoom = this.clamp(oldZoom * zoomFactor, this.minZoom, this.maxZoom);

    if (newZoom === oldZoom) return;

    const mapX = (this.canvas.scrollLeft + cursorX) / oldZoom;
    const mapY = (this.canvas.scrollTop + cursorY) / oldZoom;

    this.zoom = newZoom;
    this.render();

    this.canvas.scrollLeft = mapX * this.zoom - cursorX;
    this.canvas.scrollTop = mapY * this.zoom - cursorY;
  }

  handleCanvasMouseDown(e) {
    // Drag-to-pan only when dragging empty canvas space (not a node).
    if (e.button !== 0) return;
    if (e.target.closest(".mind-node")) return;

    this.isPanning = true;
    this.panStart.x = e.clientX;
    this.panStart.y = e.clientY;
    this.panScrollStart.left = this.canvas.scrollLeft;
    this.panScrollStart.top = this.canvas.scrollTop;
    this.canvas.classList.add("panning");
    e.preventDefault();

    const handleMouseMove = (moveEvent) => {
      if (!this.isPanning) return;
      const dx = moveEvent.clientX - this.panStart.x;
      const dy = moveEvent.clientY - this.panStart.y;
      this.canvas.scrollLeft = this.panScrollStart.left - dx;
      this.canvas.scrollTop = this.panScrollStart.top - dy;
    };

    const handleMouseUp = () => {
      this.isPanning = false;
      this.canvas.classList.remove("panning");
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
    };

    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);
  }

  autoAlignHierarchy() {
    if (!this.nodes.length) return;

    const NODE_WIDTH = 200;
    const NODE_HEIGHT = 100;
    const HORIZONTAL_GAP = 280;
    const SIBLING_GAP = 32;
    const ROOT_GAP = 72;
    const START_X = 60;
    const START_Y = 60;

    const nodeMap = new Map(this.nodes.map((node) => [node.id, node]));
    const subtreeHeights = new Map();

    const getChildren = (node) =>
      (node.children || [])
        .map((childId) => nodeMap.get(childId))
        .filter(Boolean);

    const computeSubtreeHeight = (nodeId, visiting = new Set()) => {
      if (subtreeHeights.has(nodeId)) return subtreeHeights.get(nodeId);
      if (visiting.has(nodeId)) return NODE_HEIGHT;

      visiting.add(nodeId);
      const node = nodeMap.get(nodeId);
      if (!node) return NODE_HEIGHT;

      const children = getChildren(node);
      if (children.length === 0) {
        subtreeHeights.set(nodeId, NODE_HEIGHT);
        visiting.delete(nodeId);
        return NODE_HEIGHT;
      }

      let totalChildrenHeight = 0;
      children.forEach((child, idx) => {
        totalChildrenHeight += computeSubtreeHeight(child.id, visiting);
        if (idx < children.length - 1) totalChildrenHeight += SIBLING_GAP;
      });

      const subtreeHeight = Math.max(NODE_HEIGHT, totalChildrenHeight);
      subtreeHeights.set(nodeId, subtreeHeight);
      visiting.delete(nodeId);
      return subtreeHeight;
    };

    const placeSubtree = (node, level, topY) => {
      const subtreeHeight = computeSubtreeHeight(node.id);
      const x = START_X + level * (NODE_WIDTH + HORIZONTAL_GAP);
      const y = topY + (subtreeHeight - NODE_HEIGHT) / 2;

      node.x = x;
      node.y = y;

      const children = getChildren(node);
      if (children.length === 0) return;

      let cursorY = topY;
      children.forEach((child) => {
        const childHeight = computeSubtreeHeight(child.id);
        placeSubtree(child, level + 1, cursorY);
        cursorY += childHeight + SIBLING_GAP;
      });
    };

    const roots = this.nodes
      .filter((node) => !node.parentId || !nodeMap.has(node.parentId))
      .sort((a, b) => a.id - b.id);

    let currentTopY = START_Y;
    roots.forEach((root, idx) => {
      const rootHeight = computeSubtreeHeight(root.id);
      placeSubtree(root, 0, currentTopY);
      currentTopY += rootHeight + (idx < roots.length - 1 ? ROOT_GAP : 0);
    });

    this.render();
  }

  findNodeById(id) {
    return this.nodes.find((node) => node.id === id);
  }

  findNodeByElement(element) {
    const element_id = parseInt(element.getAttribute("data-id"));
    return this.findNodeById(element_id);
  }

  handleNodeMouseDown(e) {
    const nodeElement = e.currentTarget;
    this.draggingNode = this.findNodeByElement(nodeElement);

    if (!this.draggingNode) return;

    nodeElement.classList.add("dragging");
    const startPoint = this.getCanvasPoint(e.clientX, e.clientY);
    this.dragOffset.x = startPoint.x - this.draggingNode.x;
    this.dragOffset.y = startPoint.y - this.draggingNode.y;

    const handleMouseMove = (moveEvent) => {
      if (!this.draggingNode) return;

      const point = this.getCanvasPoint(moveEvent.clientX, moveEvent.clientY);
      this.draggingNode.x = point.x - this.dragOffset.x;
      this.draggingNode.y = point.y - this.dragOffset.y;

      // Update node position in DOM
      nodeElement.style.left = this.draggingNode.x * this.zoom + "px";
      nodeElement.style.top = this.draggingNode.y * this.zoom + "px";

      // Redraw connections in real-time as node moves
      this.drawConnections();
    };

    const handleMouseUp = () => {
      if (this.draggingNode) {
        nodeElement.classList.remove("dragging");
      }
      this.draggingNode = null;
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
      this.drawConnections(); // Final draw
    };

    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);
  }

  handleNodeContextMenu(e) {
    e.preventDefault();
    e.stopPropagation();

    this.contextMenuNode = this.findNodeByElement(e.currentTarget);
    if (!this.contextMenuNode) return;

    this.contextMenu.style.display = "block";
    this.contextMenu.style.left = e.clientX + "px";
    this.contextMenu.style.top = e.clientY + "px";
  }

  handleWindowClick(e) {
    // Close context menu if clicked outside
    if (!e.target.closest(".context-menu") && !e.target.closest(".mind-node")) {
      this.contextMenu.style.display = "none";
    }

    // Handle context menu actions
    if (e.target.classList.contains("context-menu-item")) {
      const action = e.target.getAttribute("data-action");
      this.contextMenu.style.display = "none";

      if (action === "add" && this.contextMenuNode) {
        this.addChildNode(this.contextMenuNode.id);
      } else if (action === "edit" && this.contextMenuNode) {
        this.openEditModal(this.contextMenuNode.id, false);
      } else if (action === "delete" && this.contextMenuNode) {
        this.showDeleteConfirmation(this.contextMenuNode.id);
      }
    }
  }

  openEditModal(nodeId, isNew = false) {
    this.editingNodeId = nodeId;
    const node = this.findNodeById(nodeId);
    if (!node) return;

    this.nodeInput.value = node.text;
    this.nodeDescription.value = node.description || "";
    this.modalTitle.textContent = isNew ? "Create Node" : "Edit Node";

    // Set the selected color and update UI
    this.selectedColor = node.color || "gray";
    document.querySelectorAll(".color-btn").forEach((btn) => {
      btn.classList.remove("selected");
      if (btn.dataset.color === this.selectedColor) {
        btn.classList.add("selected");
      }
    });

    this.nodeModal.style.display = "flex";
    this.nodeInput.focus();
  }

  closeModal() {
    this.nodeModal.style.display = "none";
    this.editingNodeId = null;
  }

  closeConfirmModal() {
    this.confirmModal.style.display = "none";
    this.contextMenuNode = null;
  }

  saveNodeEdit() {
    if (this.editingNodeId === null) return;

    const node = this.findNodeById(this.editingNodeId);
    if (!node) return;

    const text = this.nodeInput.value.trim();
    if (!text) {
      alert("Node text cannot be empty");
      return;
    }

    node.text = text;
    node.description = this.nodeDescription.value.trim();
    node.color = this.selectedColor;
    this.render();
    this.closeModal();
  }

  showDeleteConfirmation(nodeId) {
    this.editingNodeId = nodeId;
    this.confirmModal.style.display = "flex";
  }

  deleteConfirmed() {
    if (this.editingNodeId === null) return;

    const node = this.findNodeById(this.editingNodeId);
    if (!node) return;

    const parentId = node.parentId;
    this.deleteNodeRecursive(this.editingNodeId);

    // Remove from parent's children array
    if (parentId) {
      const parent = this.findNodeById(parentId);
      if (parent) {
        parent.children = parent.children.filter(
          (id) => id !== this.editingNodeId,
        );
      }
    }

    this.render();
    this.closeConfirmModal();
  }

  deleteNodeRecursive(nodeId) {
    const node = this.findNodeById(nodeId);
    if (!node) return;

    // Delete all children first
    const childrenCopy = [...node.children];
    childrenCopy.forEach((childId) => this.deleteNodeRecursive(childId));

    // Remove the node itself
    this.nodes = this.nodes.filter((n) => n.id !== nodeId);
  }

  handleResize() {
    this.updateCanvasDimensions();
    this.render();
  }

  handleKeyboard(e) {
    if (e.key === "Escape") {
      this.closeModal();
      this.closeConfirmModal();
      this.contextMenu.style.display = "none";
    }
  }

  getConnectionPoint(node, side = "right") {
    // Get actual node element to calculate real dimensions
    const nodeElement = document.querySelector(`[data-id="${node.id}"]`);
    let nodeWidth = 200; // Default fallback
    let nodeHeight = 60; // Default fallback

    if (nodeElement) {
      // Get actual rendered dimensions
      nodeWidth = nodeElement.offsetWidth;
      nodeHeight = nodeElement.offsetHeight;
    }

    const scaledNodeX = node.x * this.zoom;
    const scaledNodeY = node.y * this.zoom;
    const scaledNodeWidth = nodeWidth * this.zoom;
    const scaledNodeHeight = nodeHeight * this.zoom;
    const centerX = scaledNodeX + scaledNodeWidth / 2;
    const centerY = scaledNodeY + scaledNodeHeight / 2;

    switch (side) {
      case "right":
        return { x: scaledNodeX + scaledNodeWidth, y: centerY };
      case "left":
        return { x: scaledNodeX, y: centerY };
      case "top":
        return { x: centerX, y: scaledNodeY };
      case "bottom":
        return { x: centerX, y: scaledNodeY + scaledNodeHeight };
      default:
        return { x: centerX, y: centerY };
    }
  }

  drawConnections() {
    this.svg.innerHTML = "";
    this.updateSVGDimensions();

    // Create a line for each parent-child relationship
    this.nodes.forEach((node) => {
      if (node.parentId) {
        const parent = this.findNodeById(node.parentId);
        // Only draw if parent and node should both be rendered
        if (
          parent &&
          !parent.collapsed &&
          this.shouldRenderNode(parent) &&
          this.shouldRenderNode(node)
        ) {
          // Get connection points anchored to node edges
          const parentPoint = this.getConnectionPoint(parent, "right");
          const childPoint = this.getConnectionPoint(node, "left");

          // Create smooth cubic bezier curve (Google-style)
          const dx = childPoint.x - parentPoint.x;
          const controlDistance = Math.max(Math.abs(dx) * 0.4, 50);

          const path = document.createElementNS(
            "http://www.w3.org/2000/svg",
            "path",
          );
          path.setAttribute(
            "d",
            `M ${parentPoint.x} ${parentPoint.y} C ${parentPoint.x + controlDistance} ${parentPoint.y} ${childPoint.x - controlDistance} ${childPoint.y} ${childPoint.x} ${childPoint.y}`,
          );
          path.setAttribute("stroke", "#80868b");
          path.setAttribute("stroke-width", "2.5");
          path.setAttribute("fill", "none");
          path.setAttribute("stroke-linecap", "round");
          path.setAttribute("stroke-linejoin", "round");

          this.svg.appendChild(path);
        }
      }
    });
  }

  toggleCollapse(nodeId) {
    const node = this.findNodeById(nodeId);
    if (node && node.children.length > 0) {
      node.collapsed = !node.collapsed;
      this.render();
    }
  }

  shouldRenderNode(node) {
    if (!node.parentId) return true; // Always render root nodes
    const parent = this.findNodeById(node.parentId);
    return parent && !parent.collapsed && this.shouldRenderNode(parent);
  }

  render() {
    // Get all current nodes
    const existingNodeElements = this.canvas.querySelectorAll(".mind-node");

    // Remove old nodes but keep SVG
    existingNodeElements.forEach((el) => el.remove());

    this.nodes.forEach((node) => {
      // Only render if node should be visible
      if (!this.shouldRenderNode(node)) return;

      const nodeElement = document.createElement("div");
      nodeElement.className = "mind-node";
      if (node.isRoot) nodeElement.classList.add("root");
      if (this.selectedNode && this.selectedNode.id === node.id) {
        nodeElement.classList.add("selected");
      }
      if (node.collapsed) nodeElement.classList.add("collapsed-node");

      // Apply per-node color, or hierarchy color when auto mode is enabled.
      nodeElement.classList.add("color-" + this.getEffectiveNodeColor(node));

      // Highlight if matches search query
      if (
        this.searchQuery &&
        (node.text.toLowerCase().includes(this.searchQuery) ||
          (node.description &&
            node.description.toLowerCase().includes(this.searchQuery)))
      ) {
        nodeElement.classList.add("highlighted");
      }

      nodeElement.setAttribute("data-id", node.id);
      nodeElement.style.left = node.x * this.zoom + "px";
      nodeElement.style.top = node.y * this.zoom + "px";
      nodeElement.style.transformOrigin = "top left";
      nodeElement.style.transform = `scale(${this.zoom})`;

      const headerDiv = document.createElement("div");
      headerDiv.className = "node-header";

      // Add collapse toggle if node has children
      if (node.children.length > 0) {
        const toggleBtn = document.createElement("button");
        toggleBtn.className = "toggle-btn";
        toggleBtn.textContent = node.collapsed ? ">" : "v";
        toggleBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          this.toggleCollapse(node.id);
        });
        headerDiv.appendChild(toggleBtn);
      }

      const textDiv = document.createElement("div");
      textDiv.className = "node-text";
      textDiv.textContent = node.text;
      textDiv.addEventListener("dblclick", (e) => {
        e.stopPropagation();
        this.enableInlineEdit(textDiv, node);
      });
      headerDiv.appendChild(textDiv);

      const descDiv = document.createElement("div");
      descDiv.className = "node-description";
      descDiv.textContent = node.description || "No description";

      const actionsDiv = document.createElement("div");
      actionsDiv.className = "node-actions";

      const editBtn = document.createElement("button");
      editBtn.className = "node-btn";
      editBtn.textContent = "Edit";
      editBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        this.openEditModal(node.id, false);
      });

      const addBtn = document.createElement("button");
      addBtn.className = "node-btn";
      addBtn.textContent = "Add";
      addBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        this.addChildNode(node.id);
      });

      actionsDiv.appendChild(editBtn);
      actionsDiv.appendChild(addBtn);

      nodeElement.appendChild(headerDiv);
      if (node.description) nodeElement.appendChild(descDiv);
      nodeElement.appendChild(actionsDiv);

      nodeElement.addEventListener("mousedown", (e) =>
        this.handleNodeMouseDown(e),
      );
      nodeElement.addEventListener("contextmenu", (e) =>
        this.handleNodeContextMenu(e),
      );

      this.canvas.appendChild(nodeElement);
    });

    // Redraw connections after nodes are in DOM and have settled
    requestAnimationFrame(() => {
      this.drawConnections();
    });
  }

  saveToJSON() {
    const data = {
      version: "1.0",
      timestamp: new Date().toISOString(),
      autoColorByHierarchy: this.autoColorByHierarchy,
      nodes: this.nodes.map((node) => ({
        id: node.id,
        text: node.text,
        description: node.description,
        parentId: node.parentId,
        children: node.children,
        x: node.x,
        y: node.y,
        isRoot: node.isRoot,
        collapsed: node.collapsed || false,
        color: node.color || "gray",
      })),
    };

    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mindmap-${new Date().toISOString().split("T")[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  loadFromJSON(e) {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = JSON.parse(event.target.result);

        // Validate data structure
        if (!Array.isArray(data.nodes)) {
          throw new Error("Invalid mindmap file format");
        }

        // Clear existing nodes
        this.nodes = [];
        this.nextId = 1;
        this.autoColorByHierarchy = !!data.autoColorByHierarchy;
        this.autoColorToggle.checked = this.autoColorByHierarchy;

        // Load nodes
        data.nodes.forEach((nodeData) => {
          const node = {
            id: nodeData.id,
            text: nodeData.text,
            description: nodeData.description || "",
            parentId: nodeData.parentId,
            children: nodeData.children || [],
            x: nodeData.x,
            y: nodeData.y,
            isRoot: nodeData.isRoot || false,
            collapsed: nodeData.collapsed || false,
            color: nodeData.color || "gray",
          };
          this.nodes.push(node);

          // Update nextId to avoid conflicts
          if (node.id >= this.nextId) {
            this.nextId = node.id + 1;
          }
        });

        this.render();
        alert("Mindmap loaded successfully!");
      } catch (error) {
        alert("Error loading file: " + error.message);
      }
    };

    reader.readAsText(file);
    e.target.value = ""; // Reset file input
  }
}

// Initialize the mindmap when DOM is ready
document.addEventListener("DOMContentLoaded", () => {
  new Mindmap();
});
