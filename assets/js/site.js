// Additions on top of the academic-homepage template:
// theme switch, cards that slide in, demo clips on paper covers, abstract toggles, and the motion strip.
(function () {
    "use strict";
    var root = document.documentElement;
    var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // ---- Theme switch: follows the system until the visitor picks one ----
    var toggle = document.getElementById("theme-toggle");
    function showThemeIcon() {
        if (!toggle) return;
        var dark = root.getAttribute("data-theme") === "dark";
        toggle.innerHTML = '<i class="fas ' + (dark ? "fa-sun" : "fa-moon") + '"></i>';
    }
    showThemeIcon();
    if (toggle) {
        toggle.addEventListener("click", function () {
            var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
            root.setAttribute("data-theme", next);
            try { localStorage.setItem("theme", next); } catch (e) {}
            showThemeIcon();
        });
    }
    if (window.matchMedia) {
        var mq = window.matchMedia("(prefers-color-scheme: dark)");
        var onSystemChange = function (e) {
            var saved = null;
            try { saved = localStorage.getItem("theme"); } catch (err) {}
            if (saved === "light" || saved === "dark") return;
            root.setAttribute("data-theme", e.matches ? "dark" : "light");
            showThemeIcon();
        };
        if (mq.addEventListener) mq.addEventListener("change", onSystemChange);
        else if (mq.addListener) mq.addListener(onSystemChange);
    }

    // ---- Cards slide up when they scroll into view ----
    if (!reduceMotion && "IntersectionObserver" in window) {
        var cards = document.querySelectorAll("main .card, main .rounded-xl.shadow-sm");
        var io = new IntersectionObserver(function (entries) {
            entries.forEach(function (en) {
                if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
            });
        }, { rootMargin: "0px 0px -5% 0px" });
        Array.prototype.forEach.call(cards, function (c, i) {
            c.classList.add("reveal");
            c.style.transitionDelay = Math.min(i * 40, 160) + "ms";
            io.observe(c);
        });
        // Settle every card even if the observer does not fire
        setTimeout(function () {
            Array.prototype.forEach.call(cards, function (c) { c.classList.add("in"); });
        }, 1200);
    }

    // ---- Paper covers: play the demo clip under the pointer, or on tap ----
    Array.prototype.forEach.call(document.querySelectorAll(".pub-cover[data-demo]"), function (cover) {
        var anim = cover.querySelector(".pub-anim");
        var src = cover.getAttribute("data-demo");
        function play() {
            if (cover.classList.contains("playing")) return;
            anim.onload = function () { cover.classList.add("playing"); };
            anim.src = src;   // setting the source again restarts the clip from its first frame
        }
        function stop() {
            anim.onload = null;
            cover.classList.remove("playing");
            anim.removeAttribute("src");
        }
        var canHover = window.matchMedia && window.matchMedia("(hover: hover)").matches;
        if (canHover) {
            cover.addEventListener("mouseenter", play);
            cover.addEventListener("mouseleave", stop);
        }
        cover.addEventListener("click", function () {
            if (canHover) return;
            if (cover.classList.contains("playing")) stop(); else play();
        });
        cover.addEventListener("keydown", function (e) {
            if (e.key !== "Enter" && e.key !== " ") return;
            e.preventDefault();
            if (cover.classList.contains("playing")) stop(); else play();
        });
        cover.addEventListener("blur", stop);
    });

    // ---- Abstract toggles ----
    Array.prototype.forEach.call(document.querySelectorAll(".abs-toggle"), function (link) {
        link.addEventListener("click", function (e) {
            e.preventDefault();
            var row = link.closest(".pub-row");
            var abs = row && row.querySelector(".pub-abstract");
            if (!abs) return;
            abs.hidden = !abs.hidden;
            link.setAttribute("aria-expanded", abs.hidden ? "false" : "true");
        });
    });

    // ---- Motion strip: three traces from the pointer, the scroll, or the phone's motion sensor ----
    var canvas = document.getElementById("motion-canvas");
    if (canvas && canvas.getContext) {
        var ctx = canvas.getContext("2d");
        var N = 140;
        var buf = [new Float32Array(N), new Float32Array(N), new Float32Array(N)];
        var cur = [0, 0, 0];        // pointer / scroll input, decays to zero
        var sensor = null;          // latest motion-sensor sample, when one is live
        var gravity = [0, 0, 0];
        var head = 0, tick = 0, w = 0, h = 0;

        function resize() {
            var dpr = window.devicePixelRatio || 1;
            var r = canvas.getBoundingClientRect();
            w = r.width; h = r.height;
            canvas.width = Math.max(1, Math.round(w * dpr));
            canvas.height = Math.max(1, Math.round(h * dpr));
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
        resize();
        window.addEventListener("resize", resize);

        var last = null;
        window.addEventListener("pointermove", function (e) {
            if (last) {
                cur[0] += (e.clientX - last.x) * 0.012;
                cur[1] += (e.clientY - last.y) * 0.012;
            }
            last = { x: e.clientX, y: e.clientY };
        }, { passive: true });
        var lastScroll = window.scrollY;
        window.addEventListener("scroll", function () {
            cur[2] += (window.scrollY - lastScroll) * 0.01;
            lastScroll = window.scrollY;
        }, { passive: true });

        function onMotion(e) {
            var a = e.accelerationIncludingGravity;
            if (!a || a.x === null) return;
            var v = [a.x, a.y, a.z];
            if (!sensor) gravity = v.slice();
            sensor = [0, 0, 0];
            for (var i = 0; i < 3; i++) {
                gravity[i] = gravity[i] * 0.9 + v[i] * 0.1;     // slow part = gravity
                sensor[i] = (v[i] - gravity[i]) / 4;            // fast part = the movement
            }
        }
        var btn = document.getElementById("motion-enable");
        if (window.DeviceMotionEvent) {
            var touch = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
            if (typeof DeviceMotionEvent.requestPermission === "function") {
                // The browser asks the visitor first, and only after a tap. Offered on phones and tablets only.
                if (btn && touch) {
                    btn.hidden = false;
                    btn.addEventListener("click", function () {
                        DeviceMotionEvent.requestPermission().then(function (state) {
                            if (state === "granted") {
                                window.addEventListener("devicemotion", onMotion);
                                btn.hidden = true;
                            }
                        }).catch(function () {});
                    });
                }
            } else if (touch) {
                window.addEventListener("devicemotion", onMotion);
            }
        }

        function color(name) { return getComputedStyle(root).getPropertyValue(name).trim() || "#888"; }

        function frame() {
            tick++;
            for (var i = 0; i < 3; i++) {
                var v = sensor ? sensor[i] : cur[i];
                if (!reduceMotion) v += 0.16 * Math.sin(tick * (0.03 + i * 0.011) + i * 2.1);   // a slow idle wave per trace
                buf[i][head] = Math.max(-1, Math.min(1, v));
                cur[i] *= 0.86;
            }
            head = (head + 1) % N;

            ctx.clearRect(0, 0, w, h);
            var names = ["--sig-x", "--sig-y", "--sig-z"];
            for (var k = 0; k < 3; k++) {
                ctx.beginPath();
                for (var j = 0; j < N; j++) {
                    var val = buf[k][(head + j) % N];
                    var x = (j / (N - 1)) * w;
                    var y = h / 2 - val * (h / 2 - 4);
                    if (j === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
                }
                ctx.strokeStyle = color(names[k]);
                ctx.lineWidth = 1.4;
                ctx.lineJoin = "round";
                ctx.stroke();
            }
            requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
    }
})();
