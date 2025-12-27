am5.ready(function() {

  // --- 1. Enhanced Color Integration Strategy ---
  const themeColors = {
    // Primary palette
    primary: am5.color(0x4f46e5),   // Indigo
    primaryLight: am5.color(0x818cf8), // Light Indigo
    secondary: am5.color(0x0ea5e9), // Sky
    secondaryLight: am5.color(0x38bdf8), // Light Sky
    danger: am5.color(0xf43f5e),    // Rose
    dangerLight: am5.color(0xfb7185), // Light Rose
    success: am5.color(0x10b981),   // Emerald
    successLight: am5.color(0x34d399), // Light Emerald
    warning: am5.color(0xf59e0b),   // Amber
    warningLight: am5.color(0xfcd34d), // Light Amber
    info: am5.color(0x8b5cf6),      // Violet
    infoLight: am5.color(0xa78bfa), // Light Violet
    text: am5.color(0x475569),
    grid: am5.color(0xe2e8f0)
  };

  // Enhanced color gradient array for multi-series charts
  const colorGradient = [
    themeColors.primary,
    themeColors.info,
    themeColors.secondary,
    themeColors.success,
    themeColors.warning,
    themeColors.danger
  ];

  // --- 1a. Dark Mode Toggle ---
  const header = document.querySelector('.main-header');
  if (header) {
    const toggleBtn = document.createElement('button');
    toggleBtn.className = 'theme-toggle';
    toggleBtn.innerHTML = '🌙';
    toggleBtn.title = "Toggle Dark Mode";
    header.appendChild(toggleBtn);

    let isDark = false;
    toggleBtn.addEventListener('click', () => {
      isDark = !isDark;
      document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
      toggleBtn.innerHTML = isDark ? '☀️' : '🌙';
      
      // Update Chart Colors
      themeColors.text = isDark ? am5.color(0x94a3b8) : am5.color(0x475569);
      themeColors.grid = isDark ? am5.color(0x334155) : am5.color(0xe2e8f0);
      
      // Re-render dashboard if data exists
      if (rawData.length > 0) updateDashboard(rawData);
    });
  }

  // --- 2. Global State ---
  let rawData = [];
  let allMetrics = [];
  let rootList = [];
  const filterState = {
    position: '',
    team: '',
    season: '',
    ageRange: ''
  };

  // --- 2a. Data Loading & Filter Initialization ---
  am5.net.load("cleaned_player_injuries_impact.csv").then(function(result) {
    rawData = parseCSV(result.response);
    
    if (rawData.length === 0) throw new Error("Dataset Empty");

    // Initialize filters with unique values
    initializeFilters(rawData);

    // Initial render with full data
    updateDashboard(rawData);

  
    
    document.getElementById("mainDashboard").style.visibility = "visible";

  }).catch(function(error) {
    console.error(error);
    const statusEl = document.getElementById("systemStatus");
    statusEl.innerHTML = `🔴 Error: ${error.message}`;
    statusEl.style.color = "#ef4444";
    statusEl.style.borderColor = "#ef4444";
  });

  // --- 3. Filter Initialization ---
  function initializeFilters(data) {
    const positions = new Set();
    const teams = new Set();
    const seasons = new Set();

    data.forEach(row => {
      if (row["Position"]) positions.add(row["Position"]);
      if (row["Team Name"]) teams.add(row["Team Name"]);
      if (row["Season"]) seasons.add(row["Season"]);
    });

    // Populate Position Filter
    const positionSelect = document.getElementById("positionFilter");
    Array.from(positions).sort().forEach(pos => {
      const option = document.createElement("option");
      option.value = pos;
      option.textContent = pos;
      positionSelect.appendChild(option);
    });

    // Populate Team Filter
    const teamSelect = document.getElementById("teamFilter");
    Array.from(teams).sort().forEach(team => {
      const option = document.createElement("option");
      option.value = team;
      option.textContent = team;
      teamSelect.appendChild(option);
    });

    // Populate Season Filter
    const seasonSelect = document.getElementById("seasonFilter");
    Array.from(seasons).sort().forEach(season => {
      const option = document.createElement("option");
      option.value = season;
      option.textContent = season;
      seasonSelect.appendChild(option);
    });

    // Add event listeners
    positionSelect.addEventListener("change", (e) => {
      filterState.position = e.target.value;
      updateDashboard(rawData);
    });

    teamSelect.addEventListener("change", (e) => {
      filterState.team = e.target.value;
      updateDashboard(rawData);
    });

    seasonSelect.addEventListener("change", (e) => {
      filterState.season = e.target.value;
      updateDashboard(rawData);
    });

    document.getElementById("ageFilter").addEventListener("change", (e) => {
      filterState.ageRange = e.target.value;
      updateDashboard(rawData);
    });

    document.getElementById("resetFilters").addEventListener("click", () => {
      filterState.position = '';
      filterState.team = '';
      filterState.season = '';
      filterState.ageRange = '';
      positionSelect.value = '';
      teamSelect.value = '';
      seasonSelect.value = '';
      document.getElementById("ageFilter").value = '';
      updateDashboard(rawData);
    });
  }

  // --- 4. Filtering Logic ---
  function filterData(data) {
    return data.filter(row => {
      // Position filter
      if (filterState.position && row["Position"] !== filterState.position) {
        return false;
      }
      // Team filter
      if (filterState.team && row["Team Name"] !== filterState.team) {
        return false;
      }
      // Season filter
      if (filterState.season && row["Season"] !== filterState.season) {
        return false;
      }
      // Age range filter
      if (filterState.ageRange) {
        const age = parseInt(row["Age"]);
        if (isNaN(age)) return false;

        const parts = filterState.ageRange.split("-");
        if (parts.length === 2) {
          const minAge = parseInt(parts[0]);
          const maxAge = parseInt(parts[1]);
          if (age < minAge || age > maxAge) return false;
        }
      }
      return true;
    });
  }

  // --- 5. Dashboard Update Function ---
  function updateDashboard(data) {
    const filtered = filterData(data);
    const metrics = processMetrics(filtered);

    // Dispose previous chart instances to prevent "Root already exists" errors
    rootList.forEach(root => root.dispose());
    rootList = [];

    // Clear existing charts
    const chartDivs = ["chartPrevalence", "chartDonut", "chartGD", "chartRating", "chartFIFA"];
    chartDivs.forEach(div => {
      const el = document.getElementById(div);
      if (el) el.innerHTML = '';
    });

    updateKPIs(metrics);
    renderCharts(metrics);
  }

  // --- 6. Parsing & Processing (Enhanced) ---
  function parseCSV(text) {
    // Handle BOM to prevent header corruption
    if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);

    const lines = text.split(/\r\n|\n/);
    const headers = lines[0].split(",").map(h => h.trim());
    const result = [];
    for (let i = 1; i < lines.length; i++) {
      if (!lines[i] || lines[i].trim() === "") continue;
      const row = lines[i].split(",");
      
      let obj = {};
      headers.forEach((h, idx) => obj[h] = row[idx] ? row[idx].trim() : "");
      result.push(obj);
    }
    return result;
  }

  function processMetrics(data) {
    const agg = {};
    data.forEach(row => {
      let injury = row["Injury"];
      if (!injury || injury === "N.A.") return;
      injury = injury.toLowerCase().replace(/\b\w/g, c => c.toUpperCase());

      const parse = (k) => { const v = parseFloat(row[k]); return isNaN(v) ? null : v; };
      const rec = parse("Recovery_Time_Days");
      const fifa = parse("FIFA rating");
      const gd1 = parse("Match1_before_injury_GD");
      const gd2 = parse("Match1_after_injury_GD");
      const rat1 = parse("Match1_before_injury_Player_rating");
      const rat2 = parse("Match1_after_injury_Player_rating");

      if (!agg[injury]) agg[injury] = { count: 0, sumRec: 0, nRec: 0, sumFIFA: 0, nFIFA: 0, sumGD1: 0, sumGD2: 0, nGD: 0, sumRat1: 0, sumRat2: 0, nRat: 0 };
      
      const s = agg[injury];
      s.count++;
      if (rec !== null) { s.sumRec += rec; s.nRec++; }
      if (fifa !== null) { s.sumFIFA += fifa; s.nFIFA++; }
      if (gd1 !== null && gd2 !== null) { s.sumGD1 += gd1; s.sumGD2 += gd2; s.nGD++; }
      if (rat1 !== null && rat2 !== null) { s.sumRat1 += rat1; s.sumRat2 += rat2; s.nRat++; }
    });

    return Object.keys(agg).map(k => {
      const s = agg[k];
      return {
        category: k,
        count: s.count,
        avg_rec: s.nRec ? s.sumRec / s.nRec : 0,
        avg_fifa: s.nFIFA ? s.sumFIFA / s.nFIFA : 0,
        avg_gd_pre: s.nGD ? s.sumGD1 / s.nGD : 0,
        avg_gd_post: s.nGD ? s.sumGD2 / s.nGD : 0,
        avg_rat_pre: s.nRat ? s.sumRat1 / s.nRat : 0,
        avg_rat_post: s.nRat ? s.sumRat2 / s.nRat : 0,
        impact: s.nGD ? (s.sumGD2 / s.nGD) - (s.sumGD1 / s.nGD) : 0
      };
    }).sort((a, b) => b.count - a.count).slice(0, 7);
  }

  function updateKPIs(data) {
    if (!data.length) return;
    const top = data[0];
    document.getElementById("valCommon").innerText = top.category;
    document.getElementById("valCommonCount").innerText = top.count;
    
    const avgRec = data.reduce((sum, d) => sum + d.avg_rec, 0) / data.length;
    document.getElementById("valRecovery").innerText = avgRec.toFixed(1);

    const worst = data.reduce((p, c) => p.impact < c.impact ? p : c);
    document.getElementById("valImpact").innerText = worst.category;
    const imp = worst.impact.toFixed(2);
    document.getElementById("valImpactScore").innerHTML = `<span style="color:${imp<0 ? '#ef4444':'#10b981'}">${imp>0?'+':''}${imp}</span>`;

    const avgRat = data.reduce((sum, d) => sum + d.avg_rat_post, 0) / data.length;
    document.getElementById("valRating").innerText = avgRat.toFixed(2);
  }

  // --- 7. Enhanced Chart Construction ---

  function makeRoot(id) {
    const root = am5.Root.new(id);
    rootList.push(root);
    root.setThemes([am5themes_Animated.new(root)]);
    root.interfaceColors.set("text", themeColors.text); 
    root.interfaceColors.set("grid", themeColors.grid);
    return root;
  }

  function renderCharts(data) {
    
    // Chart 1: Prevalence (Enhanced with gradients)
    const root1 = makeRoot("chartPrevalence");
    const c1 = root1.container.children.push(am5xy.XYChart.new(root1, { layout: root1.verticalLayout }));
    
    const x1 = c1.xAxes.push(am5xy.CategoryAxis.new(root1, { categoryField: "category", renderer: am5xy.AxisRendererX.new(root1, { cellStartLocation: 0.1, cellEndLocation: 0.9 }) }));
    x1.data.setAll(data);
    const y1a = c1.yAxes.push(am5xy.ValueAxis.new(root1, { renderer: am5xy.AxisRendererY.new(root1, {}) }));
    const y1b = c1.yAxes.push(am5xy.ValueAxis.new(root1, { renderer: am5xy.AxisRendererY.new(root1, { opposite: true }) }));

    const s1a = c1.series.push(am5xy.ColumnSeries.new(root1, { name: "Count", xAxis: x1, yAxis: y1a, valueYField: "count", categoryXField: "category" }));
    s1a.columns.template.setAll({ fill: themeColors.primary, cornerRadiusTL: 6, cornerRadiusTR: 6, strokeOpacity: 0 });
    s1a.data.setAll(data);

    const s1b = c1.series.push(am5xy.LineSeries.new(root1, { name: "Recovery (Days)", xAxis: x1, yAxis: y1b, valueYField: "avg_rec", categoryXField: "category" }));
    s1b.stroke = themeColors.danger;
    s1b.strokes.template.set("strokeWidth", 3);
    s1b.bullets.push(() => am5.Bullet.new(root1, { sprite: am5.Circle.new(root1, { radius: 5, fill: themeColors.danger, strokeWidth: 2, stroke: am5.color(0xffffff) }) }));
    s1b.data.setAll(data);
    c1.set("cursor", am5xy.XYCursor.new(root1, {}));
    c1.set("scrollbarX", am5.Scrollbar.new(root1, { orientation: "horizontal", marginBottom: 20 }));
    c1.set("legend", am5.Legend.new(root1, { centerX: am5.p50, x: am5.p50 }));


    // Chart 2: Enhanced Donut with gradient colors
    const root2 = makeRoot("chartDonut");
    const c2 = root2.container.children.push(am5percent.PieChart.new(root2, { innerRadius: am5.percent(60) }));
    const s2 = c2.series.push(am5percent.PieSeries.new(root2, { valueField: "count", categoryField: "category" }));
    s2.get("colors").set("colors", colorGradient);
    s2.data.setAll(data);
    s2.labels.template.set("visible", false);
    
    // Add Center Label
    let totalInjuries = data.reduce((acc, curr) => acc + curr.count, 0);
    c2.seriesContainer.children.push(am5.Label.new(root2, {
      textAlign: "center",
      centerY: am5.p50,
      centerX: am5.p50,
      text: `[fontSize:12px]Total[/]\n[bold fontSize:20px]${totalInjuries}[/]`,
      fill: themeColors.text
    }));
    
    // Chart 3: GD Impact - Dumbbell Chart (Better for Pre/Post comparison)
    createDumbbellChart("chartGD", data, "avg_gd_pre", "avg_gd_post", "Goal Difference Impact");

    // Chart 4: Rating Impact - Dumbbell Chart
    createDumbbellChart("chartRating", data, "avg_rat_pre", "avg_rat_post", "Player Rating Impact");

    // Chart 5: FIFA Rating - Lollipop Chart (Cleaner UI)
    const root5 = makeRoot("chartFIFA");
    const c5 = root5.container.children.push(am5xy.XYChart.new(root5, { layout: root5.verticalLayout }));
    const x5 = c5.xAxes.push(am5xy.CategoryAxis.new(root5, { categoryField: "category", renderer: am5xy.AxisRendererX.new(root5, {}) }));
    x5.data.setAll(data);
    const y5 = c5.yAxes.push(am5xy.ValueAxis.new(root5, { min: 70, max: 85, renderer: am5xy.AxisRendererY.new(root5, {}) }));
    
    const s5 = c5.series.push(am5xy.ColumnSeries.new(root5, { xAxis: x5, yAxis: y5, valueYField: "avg_fifa", categoryXField: "category" }));
    s5.columns.template.setAll({ width: 2, fill: themeColors.warning, strokeOpacity: 0 }); // Thin stick
    s5.bullets.push(function() {
      return am5.Bullet.new(root5, {
        locationY: 1,
        sprite: am5.Circle.new(root5, { radius: 8, fill: themeColors.warning, stroke: root5.interfaceColors.get("background"), strokeWidth: 2 })
      })
    });
    s5.data.setAll(data);
    c5.set("cursor", am5xy.XYCursor.new(root5, {}));
  }

  // --- Helper: Dumbbell Chart for Impact Analysis ---
  function createDumbbellChart(divId, data, f1, f2, title) {
    const root = makeRoot(divId);
    const chart = root.container.children.push(am5xy.XYChart.new(root, { layout: root.verticalLayout }));
    
    // Title
    chart.children.unshift(am5.Label.new(root, {
      text: title, fontSize: 14, fontWeight: "600", textAlign: "center", x: am5.p50, centerX: am5.p50, paddingBottom: 10
    }));

    const x = chart.xAxes.push(am5xy.CategoryAxis.new(root, { categoryField: "category", renderer: am5xy.AxisRendererX.new(root, { cellStartLocation: 0.1, cellEndLocation: 0.9 }) }));
    x.data.setAll(data);
    const y = chart.yAxes.push(am5xy.ValueAxis.new(root, { renderer: am5xy.AxisRendererY.new(root, {}) }));

    const series = chart.series.push(am5xy.ColumnSeries.new(root, {
      xAxis: x, yAxis: y, valueYField: f2, openValueYField: f1, categoryXField: "category",
      tooltip: am5.Tooltip.new(root, { labelText: "Pre: {openValueY}\nPost: {valueY}" })
    }));

    // Dumbbell Line
    series.columns.template.setAll({ width: 2, fillOpacity: 1, strokeOpacity: 0 });
    
    // Color adapter: Green if improved (Post > Pre), Red if declined
    series.columns.template.adapters.add("fill", function(fill, target) {
      if (target.dataItem) {
        return target.dataItem.get("valueY") >= target.dataItem.get("openValueY") ? themeColors.success : themeColors.danger;
      }
      return fill;
    });

    // Start Bullet (Pre - Neutral)
    series.bullets.push(() => am5.Bullet.new(root, {
      locationY: 0, sprite: am5.Circle.new(root, { radius: 4, fill: themeColors.text, fillOpacity: 0.5 })
    }));

    // End Bullet (Post - Colored)
    series.bullets.push(() => am5.Bullet.new(root, {
      locationY: 1, sprite: am5.Circle.new(root, { radius: 6, fill: series.get("fill") }) // Will inherit adapter color
    }));

    series.data.setAll(data);
    chart.set("cursor", am5xy.XYCursor.new(root, { behavior: "zoomX" }));
  }

});