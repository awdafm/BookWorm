const express = require('express')
const user = require('../models/user')
const router = express.Router()
const bcrypt = require('bcrypt')
const product = require('../models/product')
const multer = require('multer')
const fs = require('fs')
const orderItem = require('../models/order-item')
const order = require('../models/order')

//route to the landing page
router.get('/', async (req,res)=>{
    res.render("signin")

})

// role based middleware
function ensureLoggedIn(req,res,next){
    if(req.session.user) return next();
    req.flash("error_msg","Please sign in to continue.")
    res.redirect("/signinPage")
}

//funtion to upload image
var storage = multer.diskStorage({
    destination: function(req,file,cb){
        cb(null,'./uploads')

    },
    filename: function(req,file,cb){
        cb(null,file.fieldname+'_'+Date.now()+'_'+file.originalname)
    }
})

var upload = multer({
    storage:storage
}).single('productImage')

function ensureAdmin(req,res,next){
    if(req.session.user && req.session.user.isAdmin) return next();
    req.flash("error_msg","Access Denied")
    res.redirect("/signinPage")
}
function ensureUser(req,res,next){
    if(req.session.user && !req.session.user.isAdmin) return next();
    req.flash("error_msg","Access Denied")
    res.redirect("/signinPage")
}

// role based dashboards
router.get('/admin/dashboard', ensureAdmin ,async(req,res)=>{
    const products = await product.find()
    let totalProducts = Number(products.length);
    const customers = await user.find({isAdmin:false})
    let totalCustomers = Number(customers.length)
    const orders = await order.find();
    let totalOrders = Number(orders.length)
    res.render('admin/dashboard',{user:req.session.user,totalProducts,totalCustomers,totalOrders});

})
router.get('/user/dashboard', ensureUser ,async(req,res)=>{
    const products = await product.find();
    res.render('user/dashboard',{user:req.session.user,products});

})

//admin routes
router.get('/admin/products',ensureAdmin,async(req,res)=>{
    const products = await product.find()
    res.render('admin/products',{products})
})
router.get('/admin/orders', ensureAdmin, async (req, res) => {
    try {
        // Populate order items and products, also populate user info
        const orders = await order.find()
            .populate({
                path: 'orderItems',
                populate: { path: 'product', model: 'Product' }
            })
            .populate('user');

            // remove orderItems that have no product
            orders.forEach(o => {
                o.orderItems = o.orderItems.filter(oi => oi.product !== null);
            });

        res.render('admin/orders', { orders });
    } catch (e) {
        console.error(e);
        req.flash('error_msg', 'Unable to fetch orders.');
        res.redirect('/admin/dashboard');
    }
});
// GET edit order page
router.get('/admin/orders/:id/edit', ensureAdmin, async (req, res) => {
    try {
        const currentOrder = await order.findById(req.params.id);
        if (!currentOrder) {
            req.flash('error_msg', 'Order not found');
            return res.redirect('/admin/orders');
        }
        res.render('admin/edit_order', { order: currentOrder});
    } catch (e) {
        console.error(e);
        req.flash('error_msg', 'Something went wrong.');
        res.redirect('/admin/orders');
    }
});

// POST update order status
router.post('/admin/orders/:id/edit', ensureAdmin, async (req, res) => {
    try {
        const currentOrder = await order.findById(req.params.id);
        if (!currentOrder) {
            req.flash('error_msg', 'Order not found');
            return res.redirect('/admin/orders');
        }

        currentOrder.status = req.body.status;
        await currentOrder.save();

        req.flash('success_msg', 'Order status updated successfully.');
        res.redirect('/admin/orders');
    } catch (e) {
        console.error(e);
        req.flash('error_msg', 'Failed to update order status.');
        res.redirect('/admin/orders');
    }
});

router.get('/admin/orders/:id/delete',ensureAdmin,async(req,res)=>{
    try{
        const deleteOrder = await order.findById(req.params.id)
        await order.findByIdAndDelete(req.params.id)

        req.flash("success_msg",`${deleteOrder._id} deleted.`)
        res.redirect('/admin/orders')

    }catch(e){
        console.error(e)
        req.flash("error_msg","Couldnt delete the order.")
    }
})

router.get('/admin/customers',ensureAdmin,async (req,res)=>{
    try {
        const customers = await user.find({isAdmin:false}); // fetch all users
        
        res.render('admin/customers', { customers }); // pass variable correctly
    } catch (e) {
        console.error(e)
        req.flash("error_msg", "Unable to fetch customers");
        res.redirect('/admin/dashboard');
    }
    
});

router.get('/admin/delete_customer/:id',ensureAdmin,async (req,res)=>{
    let id = req.params.id;
    try{
        const deleteCustomer = await user.findById(id)
        await user.findByIdAndDelete(id)
        req.flash("success_msg",`${deleteCustomer.name} deleted.`)
        res.redirect('/admin/customers')
    }catch(e){
        console.error(e)
        req.flash("error_msg",`Something went wrong.`)
        res.redirect('/admin/customers')
    }

})




router.get('/admin/add_products',ensureAdmin,async (req,res)=>{
    res.render('admin/add_products')
})

router.post('/admin/add',ensureAdmin,upload,async(req,res)=>{
     const products = await new product({
        productImage: req.file? req.file.filename : null,
        title:req.body.title,
        author:req.body.author,
        genre:req.body.genre,
        description: req.body.description,
        price:req.body.price,
    })
    try{
        await products.save();
        req.flash("success_msg","Product added successfully!")
        res.redirect('/admin/products')
    }catch(e){
        console.error(e)
        req.flash("error_msg",`Something went wrong. Please Try Again!`)
        res.redirect('/admin/add_products')
    }

});

router.get('/admin/edit_product/:id',ensureAdmin,async (req,res)=>{
    let id = req.params.id;
    try{
        const foundProduct = await product.findById(id);

        if(!foundProduct){
            req.flash("error_msg","Product Not Found")
            return res.redirect('/admin/products')
        }

        res.render("admin/edit_product",{product:foundProduct})
    }catch(e){
        console.error(e)
        req.flash("error_msg",`Something Went Wrong.Pleas try Again.`)
        res.redirect('/admin/products')
    }
});

router.post('/admin/edit_product/:id',ensureAdmin, upload,async(req,res)=>{
    let id = req.params.id;
    let new_image = '';
    if(req.file){
        new_image = req.file.filename;
        try{
            fs.unlinkSync('./uploads/'+ req.body.old_productImage)
        }catch(e){
            console.log(`error: ${e.message}`)
        }
    }else{
       new_image = req.body.old_productImage;
    }

    try{
        await product.findByIdAndUpdate(id,{
            productImage: new_image,
            title:req.body.title,
            author:req.body.author,
            genre:req.body.genre,
            description: req.body.description,
            price:req.body.price,
        })
        req.flash("success_msg",`Successfully updated ${req.body.title}`)
        res.redirect('/admin/products')
    }catch(e){
        console.error(e)
        req.flash("error_msg",`Something went wrong. Please Try Again!`)
        res.redirect('/admin/products')
    }

    

});

router.get('/admin/delete_product/:id',ensureAdmin,async(req,res)=>{
    let id = req.params.id;
    try{
        const deleteProduct = await product.findById(id);
        if(deleteProduct){
            await product.findByIdAndDelete(id)
            fs.unlinkSync('./uploads/'+deleteProduct.productImage)
            req.flash("success_msg","Product Removed Successfully!")
            res.redirect('/admin/products')
        }
    }catch(e){
        console.error(e)
        req.flash("error_msg",`Could not remove ${deleteProduct.title}`);
        res.redirect('/admin/products')
    }
    

});


//user routes
router.get('/signinPage',(req,res)=>{
    res.render('signin')
})
router.get('/signupPage',(req,res)=>{
    res.render('signup')
})

router.post('/signup',async (req,res)=>{
    const existingUser = await user.findOne({email:req.body.email});
    if(existingUser){
        req.flash("error_msg", "Email Already Exists. Please Use Another One.")
        return res.redirect('/signupPage')
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(req.body.password,salt)

    const users = new user({
        name : req.body.name,
        email : req.body.email,
        phone : req.body.phone,
        passwordHash: hashedPassword,
        address : req.body.address,
        zip: req.body.zip,
        isAdmin : req.body.isAdmin || false
    })
    try{
        await users.save();
        req.flash("success_msg","User created successfully. You can Sign in now.")
        res.redirect('/signinPage')
        
    }catch(e){
        console.error(e)
        req.flash("error_msg",`Something went wrong. Try Again`)
        res.redirect('/signupPage')
    }
})

router.post('/signin', async (req, res) => {
    const existingUser = await user.findOne({ email: req.body.email });
    if (!existingUser || !await bcrypt.compare(req.body.password, existingUser.passwordHash)) {
        req.flash("error_msg", "Invalid credentials");
        return res.redirect("/signinPage");
    }

    req.session.user = {
        id: existingUser._id,
        name: existingUser.name,
        isAdmin: existingUser.isAdmin
    };

    if (existingUser.isAdmin) res.redirect("/admin/dashboard");
    else res.redirect("/user/dashboard");
});


// sign out
router.get('/signout', (req,res)=>{
    req.session.destroy((err)=>{
        if(err){
            console.log("Error Signing Out",err)
            res.redirect("/")

        }
        res.clearCookie("connect.sid")
        res.redirect('/')
    })
    
})
//change password
router.get('/change-password', ensureUser, (req, res) => {
    res.render('user/change_password');
});

router.post('/change-password', ensureUser, async (req, res) => {
    try {
        const userId = req.session.user.id;
        const { oldPassword, newPassword } = req.body;

        const currentUser = await user.findById(userId);

        const isMatch = await bcrypt.compare(oldPassword, currentUser.passwordHash);
        if (!isMatch) {
            req.flash('error_msg', 'Old password is incorrect.');
            return res.redirect('/change-password');
        }

        const salt = await bcrypt.genSalt(10);
        currentUser.passwordHash = await bcrypt.hash(newPassword, salt);
        await currentUser.save();

        req.flash('success_msg', 'Password updated successfully!');
        res.redirect('/user/dashboard');
    } catch (e) {
        console.error(e);
        req.flash('error_msg', 'Something went wrong. Please try again.');
        res.redirect('/user/dashboard');
    }
});
//user page routes
router.get('/product/:id', ensureUser,async(req,res)=>{
    let id = req.params.id;
    try{
        const currentProduct = await product.findById(id);

        if(!currentProduct){
            req.flash("error_msg",`Something went wrong`);
            res.redirect('/user/dashboard')
        }

        res.render('user/product',{product:currentProduct})
    }catch(e){
        console.error(e)
        req.flash("error_msg",`Something went wrong`);
        res.redirect('/user/dashboard')
    }
})

//cart related
router.get('/addToCart/:id', ensureLoggedIn, async (req, res) => {
    try {
        let productId = req.params.id;
        const userId = req.session.user.id;
        let qty = parseInt(req.query.quantity);

        // find the user by id
        const currentUser = await user.findById(userId);

        // check if product already exists in cart
        const existingItem = currentUser.cart.find(
            (item) => item.product.toString() === productId
        );

        if (existingItem) {
            // increase quantity
            existingItem.quantity += qty;
        } else {
            // add new product
            currentUser.cart.push({ product: productId, quantity: qty });
        }

        await currentUser.save();

        req.flash("success_msg", "Product added to cart!");
        res.redirect("/user/dashboard");
    } catch (e) {
        console.error(e)
        req.flash("error_msg", `Something went wrong`);
        res.redirect('/user/dashboard');
    }
});

router.get('/cart', ensureUser, async (req, res) => {
    try {
        const currentUser = await user.findById(req.session.user.id)
            .populate("cart.product"); // populate product details

        res.render('user/cart', { cartItems: currentUser.cart });
    } catch (e) {
        console.error(e)
        req.flash("error_msg", `Something went wrong.`);
        res.redirect('/user/dashboard');
    }
});

// to dlt cart items
router.get('/cart/delete/:id', ensureUser,async(req,res)=>{
    let productId = req.params.id;
    const userId = req.session.user.id;

    const currentUser = await user.findById(userId)
    try{
        // filter out the removing item
        currentUser.cart = currentUser.cart.filter(
            (item)=>{
                return item.product.toString() !== productId
            }
        );
        await currentUser.save()
        req.flash("success_msg","Product removed from cart.")
        res.redirect('/cart')
    }catch(e){
        console.error(e)
        req.flash("error_msg",`Could not remove the product from cart. `)
        res.redirect('/cart')
    }
})

//order
router.get('/cart/order', ensureUser,async(req,res)=>{
    try{
        const userId = req.session.user.id;
        const currentUser = await user.findById(userId).populate('cart.product')

        const cartItems = currentUser.cart;

        const totalPrice = cartItems.reduce(
            (acc,item)=> acc + (parseFloat(item.product.price) * item.quantity),0
        );


        res.render('user/order',{
            cartItems,
            totalPrice,
        })

    }catch(e){
        console.error(e)
        req.flash("error_msg",`Unable to place the order, Please try again.`)
        res.redirect('/user/dashboard')

    }
    
})

router.post('/order/confirm', ensureUser,async(req,res)=>{
    try{
        const {shippingAddress,city,state, phone} = req.body;
        const userId = req.session.user.id;

        //get the cart fro the current user
        const currentUser = await user.findById(userId).populate('cart.product')

        if(!currentUser.cart || currentUser.cart.length == 0){
            req.flash("error_msg","Your cart is empty")
            res.redirect('/user/dashboard')
        }

        //creating new OrderItem
        const orderItemIds = await Promise.all(currentUser.cart.map((async(item)=>{
            let newOrderItem = new orderItem({
                product: item.product._id,
                quantity: item.quantity
            })
            newOrderItem = await newOrderItem.save();
            return newOrderItem._id;
        })))

        // calculate total price
        const totalPrice = currentUser.cart.reduce(
            (acc,item) => acc + (parseFloat(item.product.price)*(item.quantity)),0
        )

        // create order
        const newOrder = new order({
            orderItems: orderItemIds,
            shippingAddress,
            city,
            state,
            phone,
            totalPrice,
            user: userId,
        });
        await newOrder.save();

        // clear the cart
        currentUser.cart = []
        await currentUser.save()

       res.redirect('/notification')


    }catch(e){
        console.error(e)
        req.flash('error_msg', `Something went wrong while placing the order.`);
        res.redirect('/user/dashboard');

    }

})

router.get('/notification',(req,res)=>{
    res.render('user/notification')
})

// view past order
router.get('/orders/history', ensureUser, async (req, res) => {
  try {
    const userId = req.session.user.id;

    const orders = await order.find({ user: userId })
      .populate({
        path: 'orderItems',          // populate orderItems
        populate: { path: 'product' } // populate the product inside orderItems
      })
      .sort({ dateOrdered: -1 });    // newest first

    res.render('user/view_order', { orders, success_msg: req.flash('success_msg'), error_msg: req.flash('error_msg') });
  } catch (e) {
    console.error(e)
    req.flash('error_msg', `Unable to fetch orders.`);
    res.redirect('/user/dashboard');
  }
});


// profile 
router.get('/profile/:id',ensureUser, async(req,res)=>{
    let id = req.params.id;
    const currentUser = await user.findById(id)
    res.render('user/profile',{user: currentUser})
})

router.post('/profile/:id', ensureUser, async(req,res)=>{
    let id = req.params.id;
    try{
        const currentUser = await user.findById(id)
        if(!currentUser){
            req.flash("error_msg",`User Unavailable`)
            res.redirect('/user/dashboard')
        }
        await user.findByIdAndUpdate(id,{
            name : req.body.name,
            email : req.body.email,
            phone : req.body.phone,
            address : req.body.address,
            zip: req.body.zip,
            isAdmin : req.body.isAdmin || false
        })
        req.flash("success_msg",`Successfully updated your profile.`)
        res.redirect('/user/dashboard')

    }catch(e){
        console.error(e)
        req.flash("error_msg",`Unable to update profile, try Again later.`)
        res.redirect('/user/dashboard')

    }
})
module.exports = router;