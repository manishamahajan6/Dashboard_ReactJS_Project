const express = require('express');
const app = express();
const cors = require("cors");
require('./db/config');
const User = require("./db/Users");
const Product = require("./db/Product");

const Jwt = require('jsonwebtoken');
const jwtKey = 'e-comm';

app.use(express.json());
app.use(cors());

app.post("/register", async (req, resp) => {
    let user = new User(req.body);
    let result = await user.save();
    result = result.toObject();
    delete result.password
    Jwt.sign({ result }, jwtKey, { expiresIn: "24h" }, (err, token) => {
        if (err) {
            resp.send({ result: 'Something went wrong, Please try after some time' })
        }
        resp.send({ result, auth: token })
    })
})

app.post("/login", async (req, resp) => {
    if (req.body.password && req.body.email) {
        let user = await User.findOne(req.body).select("-password");
        if (user) {
            Jwt.sign({ user }, jwtKey, { expiresIn: "24h" }, (err, token) => {
                if (err) {
                    resp.send({ result: "Something went wrong, Please try again later" });
                }
                resp.send({ user, auth: token });
            });
        } else {
            resp.send({ result: "No User Found" });
        }
    } else {
        resp.send({ result: "No User Found" });
    }
});


app.post("/add-product", verifyToken, async (req, resp) => {
    let product = new Product(req.body);
    let result = await product.save();
    resp.send(result);
})

app.get("/products", verifyToken, async (req, resp) => {
    let products = await Product.find();
    if (products.length > 0) {
        resp.send(products)
    } else {
        resp.send({ result: "No Products Found" })
    }
})

app.delete("/product/:id", verifyToken, async (req, resp) => {
    const result = await Product.deleteOne({ _id: req.params.id })
    resp.send(result);
});

app.get("/product/:id", verifyToken, async (req, resp) => {
    let result = await Product.findOne({ _id: req.params.id });
    if (result) {
        resp.send(result);
    } else {
        resp.send({ result: "Record Not Found" });
    }
})

app.put("/product/:id", verifyToken, async (req, resp) => {
    let result = await Product.updateOne(
        { _id: req.params.id },
        {
            $set: req.body
        }
    )
    resp.send(result);
});

app.get("/search/:key", verifyToken, async (req, resp) => {
    let result = await Product.find({
        "$or": [
            { name: { $regex: req.params.key } },
            { company: { $regex: req.params.key } },
            { category: { $regex: req.params.key } },
            { price: { $regex: req.params.key } }
        ]
    });
    resp.send(result)
})

app.get("/profile", verifyToken, async (req, resp) => {
    try {
        let token = req.headers['authorization'];
        token = token && token.split(' ')[1];
        const decoded = Jwt.verify(token, jwtKey);

        // 'user' or 'result' depending on your login/register payload
        const userData = decoded.user || decoded.result;

        if (!userData || !userData._id) {
            return resp.status(404).send({ result: "User not found" });
        }

        const user = await User.findById(userData._id).select("-password");
        if (user) {
            resp.send(user);
        } else {
            resp.status(404).send({ result: "User not found" });
        }
    } catch (err) {
        console.log(err);
        resp.status(401).send({ result: "Invalid or expired token" });
    }
});


//middleware
function verifyToken(req, resp, next) {
    let token = req.headers['authorization'];

    if (token) {
        token = token.split(' ')[1];
        console.log("middleware called if", token)
        Jwt.verify(token, jwtKey, (err, valid) => {
            if (err) {
                resp.status(401).send({ result: "Please provide valid token" });
            } else {
                next();
            }
        })
    } else {
        resp.status(403).send({ result: "Please add token with header" });
    }
    // console.log("middleware called", token)
    // next();
}


app.listen(5000);