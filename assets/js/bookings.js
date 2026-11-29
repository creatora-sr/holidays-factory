(function () {
  "use strict";
  var tripType = document.getElementById("tripType");
  var wrap = document.getElementById("multiCityWrap");
  var list = document.getElementById("multiCityList");
  var addBtn = document.getElementById("addCityBtn");
  if (!tripType || !wrap || !list || !addBtn) return;
  function toggle() { wrap.style.display = tripType.value === "multi" ? "block" : "none"; }
  tripType.addEventListener("change", toggle);
  toggle();
  function addCity() {
    var div = document.createElement("div");
    div.className = "field";
    div.style.marginBottom = "10px";
    div.innerHTML = "<select><optgroup label=\"International\"><option>Singapore</option><option>Kuala Lumpur</option><option>Dubai</option><option>Bangkok</option><option>London</option><option>Tokyo</option></optgroup><optgroup label=\"India\"><option>Delhi</option><option>Mumbai</option><option>Goa</option><option>Jaipur</option><option>Manali</option><option>Dharamshala</option><option>Shimla</option><option>Tungnath</option><option>Kashmir</option><option>Kochi</option><option>Varanasi</option><option>Agra</option><option>Udaipur</option><option>Leh</option></optgroup></select>";
    list.appendChild(div);
  }
  addBtn.addEventListener("click", addCity);
  addCity();
})();
