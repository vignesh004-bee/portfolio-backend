const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config(); 

const app = express();

// Middleware - Updated CORS for production
app.use(cors({
    origin: [
        'https://vignesh004-bee.github.io',
        'http://localhost:5173',
        'http://localhost:3000'
    ],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());

// MongoDB Connection - Use environment variable
const MONGODB_URI = process.env.MONGODB_URI || "mongodb+srv://VigneshE:vignesh15@vignesh15.e0omsu6.mongodb.net/contactdb?retryWrites=true&w=majority";

console.log('🔍 Attempting to connect to MongoDB...');
console.log('📍 Database name in URI: contactdb');

if (!MONGODB_URI) {
    console.error("❌ FATAL ERROR: MONGODB_URI is not defined.");
    process.exit(1);
}

mongoose.connect(MONGODB_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
})
.then(() => {
    console.log('✅ MongoDB Connected Successfully');
    console.log('📊 Connected to database:', mongoose.connection.db.databaseName);
})
.catch((err) => {
    console.error('❌ MongoDB Connection Error:', err);
});

// Monitor connection events
mongoose.connection.on('connected', () => {
    console.log('🔗 Mongoose connected to MongoDB');
});

mongoose.connection.on('error', (err) => {
    console.error('❌ Mongoose connection error:', err);
});

mongoose.connection.on('disconnected', () => {
    console.log('🔌 Mongoose disconnected from MongoDB');
});

// Contact Schema - Changed collection name to 'contacts'
const contactSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Name is required'],
        trim: true,
        minlength: [2, 'Name must be at least 2 characters']
    },
    email: {
        type: String,
        required: [true, 'Email is required'],
        trim: true,
        lowercase: true,
        match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email address']
    },
    phone: {
        type: String,
        required: [true, 'Phone number is required'],
        match: [/^[0-9]{10}$/, 'Phone number must be exactly 10 digits']
    },
    message: {
        type: String,
        maxlength: [1500, 'Message cannot exceed 1500 characters']
    },
    submittedAt: {
        type: Date,
        default: Date.now
    }
}, {
    collection: 'contacts' // Changed collection name
});

// Contact Model
const Contact = mongoose.model('Contact', contactSchema);

console.log('📝 Model created with collection name: contacts');

// Root route - Welcome message
app.get('/', (req, res) => {
    res.json({
        success: true,
        message: 'Portfolio Backend API is running!',
        endpoints: {
            health: '/api/health',
            submitContact: 'POST /api/contact',
            getContacts: 'GET /api/contacts',
            testDatabase: 'GET /api/test-db'
        }
    });
});

// POST - Submit contact form
app.post('/api/contact', async (req, res) => {
    console.log('\n🔔 New POST request received at /api/contact');
    console.log('📦 Request body:', req.body);
    
    try {
        const { name, email, phone, message } = req.body;

        console.log('📋 Extracted data:');
        console.log('  - Name:', name);
        console.log('  - Email:', email);
        console.log('  - Phone:', phone);
        console.log('  - Message:', message ? message.substring(0, 50) + '...' : 'empty');

        // Create new contact
        const newContact = new Contact({
            name,
            email,
            phone,
            message: message || ''
        });

        console.log('💾 Attempting to save to MongoDB...');
        console.log('🗂️ Target collection: contacts');
        console.log('🏢 Target database:', mongoose.connection.db.databaseName);

        // Save to database
        const savedContact = await newContact.save();
        
        console.log('✅ Successfully saved to MongoDB!');
        console.log('🆔 Document ID:', savedContact._id);
        console.log('📊 Full saved document:', savedContact);

        // Verify it's actually in the database
        const verifyContact = await Contact.findById(savedContact._id);
        if (verifyContact) {
            console.log('✅ VERIFICATION: Document found in database');
        } else {
            console.log('⚠️ WARNING: Document not found during verification!');
        }

        res.status(201).json({
            success: true,
            message: 'Contact form submitted successfully. Data saved to MongoDB.',
            data: {
                id: savedContact._id,
                name: savedContact.name,
                email: savedContact.email,
                submittedAt: savedContact.submittedAt,
                collection: 'contacts',
                database: mongoose.connection.db.databaseName
            }
        });

    } catch (error) {
        console.error('❌ ERROR saving contact:', error);
        console.error('❌ Error name:', error.name);
        console.error('❌ Error message:', error.message);
        console.error('❌ Full error:', error);
        
        if (error.name === 'ValidationError') {
            console.log('⚠️ Validation Error Details:');
            Object.keys(error.errors).forEach(key => {
                console.log(`  - ${key}: ${error.errors[key].message}`);
            });
            
            return res.status(400).json({
                success: false,
                message: 'Validation failed. Check input data.',
                errors: Object.values(error.errors).map(err => err.message)
            });
        }
        
        if (error.code === 11000) {
            console.log('⚠️ Duplicate Key Error');
            return res.status(400).json({
                success: false,
                message: 'This email has already submitted a message recently. Thank you!',
            });
        }

        res.status(500).json({
            success: false,
            message: 'Server error. Please try again later.',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
});

// GET - Retrieve all contacts
app.get('/api/contacts', async (req, res) => {
    console.log('\n🔔 GET request received at /api/contacts');
    
    try {
        const contacts = await Contact.find().sort({ submittedAt: -1 });
        
        console.log(`✅ Found ${contacts.length} contacts in database`);
        console.log('🗂️ Collection:', 'contacts');
        console.log('🏢 Database:', mongoose.connection.db.databaseName);
        
        if (contacts.length > 0) {
            console.log('📝 Latest contact:', {
                name: contacts[0].name,
                email: contacts[0].email,
                submittedAt: contacts[0].submittedAt
            });
        }
        
        res.status(200).json({
            success: true,
            count: contacts.length,
            collection: 'contacts',
            database: mongoose.connection.db.databaseName,
            data: contacts
        });
    } catch (error) {
        console.error('❌ Error fetching contacts:', error);
        res.status(500).json({
            success: false,
            message: 'Server error. Please try again later.'
        });
    }
});

// GET - Retrieve single contact by ID
app.get('/api/contact/:id', async (req, res) => {
    console.log('\n🔔 GET request for contact ID:', req.params.id);
    
    try {
        const contact = await Contact.findById(req.params.id);
        
        if (!contact) {
            console.log('⚠️ Contact not found');
            return res.status(404).json({
                success: false,
                message: 'Contact not found'
            });
        }

        console.log('✅ Contact found:', contact);
        
        res.status(200).json({
            success: true,
            data: contact
        });
    } catch (error) {
        console.error('❌ Error fetching contact:', error);
        res.status(500).json({
            success: false,
            message: 'Server error. Please try again later.'
        });
    }
});

// DELETE - Delete a contact
app.delete('/api/contact/:id', async (req, res) => {
    console.log('\n🔔 DELETE request for contact ID:', req.params.id);
    
    try {
        const contact = await Contact.findByIdAndDelete(req.params.id);
        
        if (!contact) {
            console.log('⚠️ Contact not found');
            return res.status(404).json({
                success: false,
                message: 'Contact not found'
            });
        }

        console.log('✅ Contact deleted successfully');
        
        res.status(200).json({
            success: true,
            message: 'Contact deleted successfully'
        });
    } catch (error) {
        console.error('❌ Error deleting contact:', error);
        res.status(500).json({
            success: false,
            message: 'Server error. Please try again later.'
        });
    }
});

// TEST ROUTE - Direct database write test
app.get('/api/test-db', async (req, res) => {
    console.log('\n🧪 Testing direct database write...');
    
    try {
        const testContact = new Contact({
            name: 'Test User',
            email: `test${Date.now()}@example.com`,
            phone: '1234567890',
            message: 'This is a test message to verify database connection'
        });
        
        const saved = await testContact.save();
        console.log('✅ Test document saved:', saved);
        
        // Try to find it immediately
        const found = await Contact.findById(saved._id);
        console.log('✅ Test document found:', found ? 'YES' : 'NO');
        
        // List all collections
        const collections = await mongoose.connection.db.listCollections().toArray();
        console.log('📚 All collections in database:');
        collections.forEach(col => console.log('  -', col.name));
        
        res.json({
            success: true,
            message: 'Database test successful',
            testDocument: saved,
            foundInDb: !!found,
            allCollections: collections.map(c => c.name),
            database: mongoose.connection.db.databaseName
        });
    } catch (error) {
        console.error('❌ Test failed:', error);
        res.status(500).json({
            success: false,
            message: 'Test failed',
            error: error.message
        });
    }
});

// Health check route
app.get('/api/health', (req, res) => {
    const isConnected = mongoose.connection.readyState === 1;
    
    console.log('\n🏥 Health check requested');
    console.log('📊 MongoDB Status:', isConnected ? 'Connected' : 'Disconnected');
    console.log('🏢 Database:', mongoose.connection.db ? mongoose.connection.db.databaseName : 'Not connected');
    
    res.status(200).json({
        success: true,
        message: 'Server is running',
        mongodb: {
            connected: isConnected,
            database: mongoose.connection.db ? mongoose.connection.db.databaseName : null,
            readyState: mongoose.connection.readyState
        },
        environment: process.env.NODE_ENV || 'development',
        timestamp: new Date().toISOString()
    });
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error('❌ Unhandled error:', err.stack);
    res.status(500).json({
        success: false,
        message: 'Something went wrong!',
        error: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
});

// Start Server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log('\n' + '='.repeat(50));
    console.log(`🚀 Server is running on port ${PORT}`);
    console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log(`🔗 API Base URL: http://localhost:${PORT}`);
    console.log('\n📍 Available Endpoints:');
    console.log('  - GET    /');
    console.log('  - POST   /api/contact');
    console.log('  - GET    /api/contacts');
    console.log('  - GET    /api/contact/:id');
    console.log('  - DELETE /api/contact/:id');
    console.log('  - GET    /api/health');
    console.log('  - GET    /api/test-db (TEST ROUTE)');
    console.log('='.repeat(50) + '\n');
});