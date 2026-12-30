if (new URLSearchParams(location.search).has("dev")) import("./main.jsx");
else import("./Player.jsx");
