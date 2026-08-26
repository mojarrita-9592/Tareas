document.addEventListener("DOMContentLoaded", () => {
  const courseTeachers = {
    "Administración de Base de Datos": "Ivan",
    "Principios de Ciberseguridad": "Chucho",
    "Fundamentos Web": "Rojano",
    "Gestión del Proceso de Desarrollo de Software": "Fredy",
    "Liderazgo y Emprendimiento": "Sin maestro asignado",
    "Interfaces de Usuario Avanzadas": "Godoy"
  };

  const form = document.getElementById("task-form");
  const subjectSelect = document.getElementById("subject-select");
  const teacherInput = document.getElementById("teacher");
  const tasksContainer = document.getElementById("tasks-container");
  const searchInput = document.getElementById("filter-search");
  const filterSubject = document.getElementById("filter-subject");
  const statusSelect = document.getElementById("filter-status");
  const btnTheme = document.getElementById("btn-theme");
  const btnNotifications = document.getElementById("btn-notifications");
  const btnExportJson = document.getElementById("btn-export-json");
  const btnExportIcs = document.getElementById("btn-export-ics");
  const importJsonFile = document.getElementById("import-json-file");

  let tasks = JSON.parse(localStorage.getItem("academic_tasks_v3")) || [];

  // ================= TEMA OSCURO =================
  const currentTheme = localStorage.getItem("theme") || "light";
  document.documentElement.setAttribute("data-theme", currentTheme);
  btnTheme.textContent = currentTheme === "dark" ? "☀️" : "🌙";

  btnTheme.addEventListener("click", () => {
    const activeTheme = document.documentElement.getAttribute("data-theme");
    const nextTheme = activeTheme === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", nextTheme);
    localStorage.setItem("theme", nextTheme);
    btnTheme.textContent = nextTheme === "dark" ? "☀️" : "🌙";
  });

  // ================= NOTIFICACIONES =================
  btnNotifications.addEventListener("click", () => {
    if (!("Notification" in window)) {
      alert("Tu navegador no soporta notificaciones.");
      return;
    }
    Notification.requestPermission().then((perm) => {
      if (perm === "granted") {
        new Notification("Notificaciones activadas", {
          body: "Se te notificará cuando una tarea esté a ≤ 12 horas de vencer."
        });
      }
    });
  });

  function checkNotifications() {
    if (!("Notification" in window) || Notification.permission !== "granted") return;

    const now = new Date();
    const notifiedMap = JSON.parse(localStorage.getItem("notified_tasks") || "{}");

    tasks.forEach(task => {
      if (task.completed) return;
      const diffHours = (new Date(task.dueDate) - now) / (1000 * 60 * 60);

      if (diffHours > 0 && diffHours <= 12 && !notifiedMap[task.id]) {
        new Notification(`⚠️ Tarea por vencer: ${task.subject}`, {
          body: `"${task.title}" vence en menos de ${Math.ceil(diffHours)} horas.`
        });
        notifiedMap[task.id] = true;
      }
    });

    localStorage.setItem("notified_tasks", JSON.stringify(notifiedMap));
  }

  setInterval(checkNotifications, 60000);

  // ================= ASIGNACIÓN DE MAESTRO =================
  subjectSelect.addEventListener("change", (e) => {
    teacherInput.value = courseTeachers[e.target.value] || "";
  });

  function saveTasks() {
    localStorage.setItem("academic_tasks_v3", JSON.stringify(tasks));
  }

  // ================= RELOJ REGRESIVO =================
  function formatCountdown(dueDateStr, completed) {
    if (completed) return "Completada";

    const diff = new Date(dueDateStr) - new Date();
    if (diff <= 0) return "Vencida";

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const minutes = Math.floor((diff / (1000 * 60)) % 60);
    const seconds = Math.floor((diff / 1000) % 60);

    if (days > 0) {
      return `${days}d ${hours}h ${minutes}m restantes`;
    }
    return `${hours}h ${minutes}m ${seconds}s restantes`;
  }

  function getStatusBadge(dueDateStr, completed) {
    if (completed) return '<span class="badge" style="background:#64748b;color:#fff">Completada</span>';

    const now = new Date();
    const diffHours = (new Date(dueDateStr) - now) / (1000 * 60 * 60);

    if (diffHours < 0) {
      return '<span class="badge badge-overdue">¡VENCIDA!</span>';
    } else if (diffHours <= 12) {
      return '<span class="badge badge-urgent-12h">🚨 CRÍTICA (≤ 12 hrs)</span>';
    }
    return '';
  }

  // ================= EXPORTACIÓN MASIVA A GOOGLE CALENDAR (.ICS) =================
  btnExportIcs.addEventListener("click", () => {
    const pendingTasks = tasks.filter(t => !t.completed);

    if (pendingTasks.length === 0) {
      alert("No hay tareas pendientes para exportar al calendario.");
      return;
    }

    const toICSDate = (d) => d.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
    const nowStr = toICSDate(new Date());

    let icsEvents = [];

    pendingTasks.forEach(task => {
      const end = new Date(task.dueDate);
      const start = new Date(end.getTime() - (60 * 60 * 1000));

      icsEvents.push(
        "BEGIN:VEVENT",
        `UID:${task.id}@tareas.local`,
        `DTSTAMP:${nowStr}`,
        `DTSTART:${toICSDate(start)}`,
        `DTEND:${toICSDate(end)}`,
        `SUMMARY:Entrega: ${task.title} (${task.subject})`,
        `DESCRIPTION:Profesor: ${task.teacher}\\nPrioridad: ${task.priority.toUpperCase()}`,
        "STATUS:CONFIRMED",
        "END:VEVENT"
      );
    });

    const icsContent = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Gestor Tareas Escolares//ES",
      "CALSCALE:GREGORIAN",
      ...icsEvents,
      "END:VCALENDAR"
    ].join("\r\n");

    const blob = new Blob([icsContent], { type: "text/calendar;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `entregas_pendientes_${new Date().toISOString().slice(0, 10)}.ics`;
    link.click();
    URL.revokeObjectURL(link.href);
  });

  // ================= RENDERIZADO =================
  function renderTasks() {
    const query = searchInput.value.toLowerCase();
    const selectedSubject = filterSubject.value;
    const filterStatus = statusSelect.value;
    const now = new Date();

    tasksContainer.innerHTML = "";

    const filtered = tasks.filter(task => {
      const matchesQuery = task.title.toLowerCase().includes(query) ||
                           task.subject.toLowerCase().includes(query) ||
                           task.teacher.toLowerCase().includes(query);

      const matchesSubject = selectedSubject === "all" || task.subject === selectedSubject;
      if (!matchesQuery || !matchesSubject) return false;

      const diffHours = (new Date(task.dueDate) - now) / (1000 * 60 * 60);

      if (filterStatus === "completed") return task.completed;
      if (filterStatus === "pending") return !task.completed;
      if (filterStatus === "urgent") return !task.completed && diffHours > 0 && diffHours <= 12;

      return true;
    });

    if (filtered.length === 0) {
      tasksContainer.innerHTML = '<p style="color: var(--text-muted); text-align: center; padding: 24px;">No hay tareas que mostrar con los filtros actuales.</p>';
      return;
    }

    // Ordenamiento: 
    // 1. Completadas al final
    // 2. Tareas <= 12 horas hasta arriba
    // 3. Prioridad Alta > Media > Baja
    // 4. Fecha más cercana
    filtered.sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;

      const diffA = (new Date(a.dueDate) - now) / (1000 * 60 * 60);
      const diffB = (new Date(b.dueDate) - now) / (1000 * 60 * 60);

      const isUrgent12A = !a.completed && diffA > 0 && diffA <= 12;
      const isUrgent12B = !b.completed && diffB > 0 && diffB <= 12;

      if (isUrgent12A && !isUrgent12B) return -1;
      if (!isUrgent12A && isUrgent12B) return 1;

      const priorityWeight = { alta: 3, media: 2, baja: 1 };
      const weightA = isUrgent12A ? 4 : (priorityWeight[a.priority] || 1);
      const weightB = isUrgent12B ? 4 : (priorityWeight[b.priority] || 1);

      if (weightA !== weightB) return weightB - weightA;

      return new Date(a.dueDate) - new Date(b.dueDate);
    });

    filtered.forEach(task => {
      const dueDate = new Date(task.dueDate);
      const diffHours = (dueDate - now) / (1000 * 60 * 60);
      const isUrgent12 = !task.completed && diffHours > 0 && diffHours <= 12;

      const card = document.createElement("div");
      card.className = `task-item priority-${task.priority} ${isUrgent12 ? 'urgent-12h' : ''} ${task.completed ? 'completed' : ''}`;

      const formattedDate = dueDate.toLocaleDateString("es-MX", {
        weekday: 'short',
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      });

      const effectivePriority = isUrgent12 ? 'ALTA (AUTOMÁTICA)' : task.priority.toUpperCase();

      card.innerHTML = `
        <div class="task-info">
          <div class="subject-tag">Materia: ${task.subject}</div>
          <div class="task-title">
            <span>${task.title}</span>
            ${getStatusBadge(task.dueDate, task.completed)}
          </div>
          <div class="task-meta">
            <span><strong>Profesor:</strong> ${task.teacher}</span>
            <span><strong>Vence:</strong> ${formattedDate}</span>
            <span><strong>Prioridad:</strong> ${effectivePriority}</span>
            <span class="countdown-timer ${isUrgent12 ? 'urgent' : ''}" data-due="${task.dueDate}" data-completed="${task.completed}">
              ⏳ ${formatCountdown(task.dueDate, task.completed)}
            </span>
          </div>
        </div>
        <div class="task-actions">
          <button class="btn btn-complete" data-id="${task.id}">
            ${task.completed ? "Desmarcar" : "Completar"}
          </button>
          <button class="btn btn-delete" data-id="${task.id}">Eliminar</button>
        </div>
      `;

      tasksContainer.appendChild(card);
    });
  }

  // Ticker regresivo cada segundo
  setInterval(() => {
    const timers = document.querySelectorAll(".countdown-timer");
    timers.forEach(timer => {
      const due = timer.getAttribute("data-due");
      const comp = timer.getAttribute("data-completed") === "true";
      timer.innerHTML = `⏳ ${formatCountdown(due, comp)}`;
    });
  }, 1000);

  // ================= FORMULARIO =================
  form.addEventListener("submit", (e) => {
    e.preventDefault();

    const selectedSubject = subjectSelect.value;
    if (!selectedSubject) return;

    const newTask = {
      id: Date.now(),
      subject: selectedSubject,
      teacher: courseTeachers[selectedSubject] || "Sin maestro asignado",
      title: document.getElementById("title").value.trim(),
      dueDate: document.getElementById("due-date").value,
      priority: document.getElementById("priority").value,
      completed: false,
      createdAt: new Date().toISOString()
    };

    tasks.push(newTask);
    saveTasks();
    renderTasks();
    checkNotifications();

    form.reset();
    teacherInput.value = "";
  });

  // ================= ACCIONES DE TAREA =================
  tasksContainer.addEventListener("click", (e) => {
    const id = Number(e.target.dataset.id);
    if (!id) return;

    if (e.target.classList.contains("btn-complete")) {
      const task = tasks.find(t => t.id === id);
      if (task) task.completed = !task.completed;
      saveTasks();
      renderTasks();
    } else if (e.target.classList.contains("btn-delete")) {
      tasks = tasks.filter(t => t.id !== id);
      saveTasks();
      renderTasks();
    }
  });

  // ================= RESPALDO JSON =================
  btnExportJson.addEventListener("click", () => {
    const dataStr = JSON.stringify(tasks, null, 2);
    const blob = new Blob([dataStr], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `respaldo_tareas_${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
  });

  importJsonFile.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const imported = JSON.parse(event.target.result);
        if (Array.isArray(imported)) {
          tasks = imported;
          saveTasks();
          renderTasks();
          alert("¡Respaldo importado correctamente!");
        } else {
          alert("El archivo no tiene el formato correcto.");
        }
      } catch (err) {
        alert("Error al procesar el archivo JSON.");
      }
    };
    reader.readAsText(file);
  });

  searchInput.addEventListener("input", renderTasks);
  filterSubject.addEventListener("change", renderTasks);
  statusSelect.addEventListener("change", renderTasks);

  renderTasks();
  checkNotifications();
});