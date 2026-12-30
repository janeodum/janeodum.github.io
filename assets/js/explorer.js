(() => {
  "use strict";

  const storageKey = "jane-odum-explorer-v1";
  const visitMissions = ["research", "projects", "publications"];
  const questions = [
    {
      question: "A forecast gives a range of possible outcomes. What does that help us understand?",
      answers: ["The exact future, with no uncertainty", "The uncertainty around a prediction", "How much training data can be deleted"],
      correct: 1,
      explanation:
        "A range communicates uncertainty. My probabilistic forecasting research explores possible futures, so decisions can account for more than a single prediction.",
    },
    {
      question: "An AI tool needs to work where connectivity is unreliable. Which design is the best fit?",
      answers: ["Require a constant cloud connection", "Upload every input before showing results", "Support inference on the device, offline"],
      correct: 2,
      explanation:
        "On-device inference can keep a tool useful without a reliable connection. That is one of the constraints I build for in low-resource environments.",
    },
    {
      question: "What makes a forecasting model multimodal?",
      answers: [
        "It combines different kinds of input, such as numbers and text",
        "It always predicts more than one year ahead",
        "It only works with images",
      ],
      correct: 0,
      explanation:
        "Multimodal models combine different kinds of information. My research explores how numerical time series and other signals can work together.",
    },
  ];
  const panel = document.getElementById("explorer");
  const returnLink = document.querySelector("[data-explorer-return]");
  const script = document.querySelector("script[data-explorer-base]");
  if (!script || (!panel && !returnLink)) return;

  const emptyState = () => ({ visits: [], answers: [] });
  let storageAvailable = true;
  function readState() {
    try {
      const stored = JSON.parse(localStorage.getItem(storageKey) || "null");
      return {
        visits: visitMissions.filter((id) => Array.isArray(stored?.visits) && stored.visits.includes(id)),
        answers: questions.map((_, index) => index).filter((id) => Array.isArray(stored?.answers) && stored.answers.includes(id)),
      };
    } catch {
      // Invalid saved JSON is treated as a fresh trail; blocked storage is checked on save.
      return emptyState();
    }
  }
  let state = readState();
  let activeQuestion = 0;
  function saveState() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
      storageAvailable = true;
    } catch {
      storageAvailable = false;
    }
  }

  const basePath = new URL(script.dataset.explorerBase, location.origin).pathname;
  const relativePath = location.pathname.startsWith(basePath) ? location.pathname.slice(basePath.length) : "";
  const section = relativePath.split("/")[0];
  // Award a visit on the destination page, never merely for clicking a link.
  if (visitMissions.includes(section) && !state.visits.includes(section)) state.visits.push(section);
  saveState();

  function render() {
    const quizComplete = state.answers.length === questions.length;
    const score = state.visits.length * 20 + (quizComplete ? 40 : 0);
    document.querySelectorAll("[data-explorer-score]").forEach((el) => {
      el.textContent = `${score} / 100 XP`;
    });
    if (returnLink) returnLink.hidden = false;
    if (!panel) return;
    panel.hidden = false;
    panel.querySelector("[data-explorer-progress]").value = score;
    panel.querySelector("[data-explorer-progress]").textContent = `${score} / 100`;
    panel.querySelector("[data-explorer-count]").textContent = `${state.visits.length + Number(quizComplete)} of 4 missions complete`;
    panel.querySelector("[data-explorer-rank]").textContent =
      score === 100 ? "Signal Finder" : score >= 60 ? "Field researcher" : score > 0 ? "Explorer" : "Curious visitor";
    panel.querySelector("[data-explorer-badge]").classList.toggle("is-complete", score === 100);
    panel.querySelector("[data-explorer-completion]").hidden = score !== 100;
    panel.querySelector("[data-explorer-storage]").textContent = storageAvailable
      ? "Progress stays in this browser. No account needed."
      : "Browser storage is unavailable. Progress lasts only on this page.";
    panel.querySelectorAll("[data-explorer-mission]").forEach((mission) => {
      const id = mission.dataset.explorerMission;
      const complete = id === "quiz" ? quizComplete : state.visits.includes(id);
      mission.classList.toggle("is-complete", complete);
      mission.querySelector("[data-mission-status]").textContent = complete ? "✓ Complete" : id === "quiz" ? "+40 XP" : "+20 XP";
    });
  }
  render();

  const quiz = panel?.querySelector("#explorer-quiz");
  const questionTitle = panel?.querySelector("[data-quiz-question]");
  const next = panel?.querySelector("[data-quiz-next]");

  function showQuestion(focus = false) {
    const answers = panel.querySelector("[data-quiz-answers]");
    const feedback = panel.querySelector("[data-quiz-feedback]");
    answers.replaceChildren();
    feedback.textContent = "";
    next.hidden = true;
    activeQuestion = questions.findIndex((_, index) => !state.answers.includes(index));
    if (activeQuestion === -1) {
      panel.querySelector("[data-quiz-step]").textContent = "Challenge complete · 40 XP earned";
      questionTitle.textContent = "You found the signal.";
      feedback.textContent =
        "Uncertainty, offline inference, and multimodal learning: three ideas behind my work. " +
        (state.visits.length === visitMissions.length
          ? "You completed the discovery trail and earned your Signal Finder badge."
          : "Finish the discovery trail to unlock your Signal Finder badge.");
    } else {
      const question = questions[activeQuestion];
      panel.querySelector("[data-quiz-step]").textContent = `Question ${activeQuestion + 1} of ${questions.length} · Take your time`;
      questionTitle.textContent = question.question;
      question.answers.forEach((answer, index) => {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = answer;
        button.addEventListener("click", () => {
          if (state.answers.includes(activeQuestion)) return;
          if (index !== question.correct) {
            button.dataset.result = "incorrect";
            feedback.textContent = "Not quite. Try another answer — there is no penalty for exploring.";
            return;
          }
          answers.querySelectorAll("button").forEach((option) => {
            option.disabled = true;
            delete option.dataset.result;
          });
          button.dataset.result = "correct";
          state.answers.push(activeQuestion);
          saveState();
          render();
          feedback.textContent = `Correct! ${question.explanation}`;
          next.textContent = state.answers.length === questions.length ? "See your result →" : "Next question →";
          next.hidden = false;
        });
        answers.append(button);
      });
    }
    if (focus) questionTitle.focus();
  }

  panel?.querySelector("[data-quiz-start]").addEventListener("click", (event) => {
    quiz.hidden = !quiz.hidden;
    event.currentTarget.setAttribute("aria-expanded", String(!quiz.hidden));
    if (!quiz.hidden) showQuestion(true);
  });
  next?.addEventListener("click", () => showQuestion(true));
  panel?.querySelector("[data-explorer-reset]").addEventListener("click", () => {
    state = emptyState();
    saveState();
    quiz.hidden = true;
    panel.querySelector("[data-quiz-start]").setAttribute("aria-expanded", "false");
    render();
    panel.querySelector("[data-explorer-announcement]").textContent = "Progress reset. Your discovery trail is ready to begin again.";
  });

  function refresh() {
    if (storageAvailable) state = readState();
    render();
    if (quiz && !quiz.hidden) showQuestion();
  }
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) refresh();
  });
  window.addEventListener("storage", (event) => {
    if (event.key === storageKey || event.key === null) refresh();
  });
})();
