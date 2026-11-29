exports.homePage = (req, res) => {
    res.render("home", { title: "Home Page" });
};

exports.menPage = (req, res) => {
    res.render("men");
};

exports.womenPage = (req, res) => {
    res.render("women");
};

exports.kidsPage = (req, res) => {
    res.render("kids");
};

exports.beautyPage = (req, res) => {
    res.render("beauty");
};

exports.homeLivingPage = (req, res) => {
    res.render("home-living");
};