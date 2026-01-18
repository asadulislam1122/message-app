const { useState, useEffect, useRef, useCallback } = React;

// Secure Storage Utility
const SecureStorage = {
    setItem: (key, value) => {
        try {
            localStorage.setItem(key, JSON.stringify(value));
        } catch (error) {
            console.error('Storage error:', error);
        }
    },
    getItem: (key) => {
        try {
            const item = localStorage.getItem(key);
            return item ? JSON.parse(item) : null;
        } catch (error) {
            console.error('Storage error:', error);
            return null;
        }
    },
    removeItem: (key) => {
        try {
            localStorage.removeItem(key);
        } catch (error) {
            console.error('Storage error:', error);
        }
    }
};

// Authentication Service
const AuthService = {
    users: SecureStorage.getItem('users') || [],
    currentUser: SecureStorage.getItem('currentUser'),

    register: async (userData) => {
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        const existingUser = AuthService.users.find(user => user.email === userData.email);
        if (existingUser) {
            throw new Error('User with this email already exists');
        }

        const newUser = {
            id: Date.now().toString(),
            fullName: userData.fullName,
            email: userData.email,
            profilePicture: userData.profilePicture,
            createdAt: new Date().toISOString(),
            lastSeen: new Date().toISOString(),
            online: true // New users start as online
        };

        const userWithAuth = {
            ...newUser,
            passwordHash: btoa(userData.password)
        };

        AuthService.users.push(userWithAuth);
        
        SecureStorage.setItem('users', AuthService.users);
        
        return newUser;
    },

    login: async (email, password) => {
        await new Promise(resolve => setTimeout(resolve, 800));
        
        const user = AuthService.users.find(u => u.email === email);
        if (!user || atob(user.passwordHash) !== password) {
            throw new Error('Invalid email or password');
        }

        // Mark user as online immediately
        user.online = true;
        user.lastSeen = new Date().toISOString();
        SecureStorage.setItem('users', AuthService.users);

        const publicUser = {
            id: user.id,
            fullName: user.fullName,
            email: user.email,
            profilePicture: user.profilePicture,
            createdAt: user.createdAt,
            online: true // Ensure online status is included
        };

        AuthService.currentUser = publicUser;
        SecureStorage.setItem('currentUser', publicUser);
        
        return publicUser;
    },

    logout: () => {
        if (AuthService.currentUser) {
            const user = AuthService.users.find(u => u.id === AuthService.currentUser.id);
            if (user) {
                user.online = false;
                user.lastSeen = new Date().toISOString();
                SecureStorage.setItem('users', AuthService.users);
            }
        }
        
        AuthService.currentUser = null;
        SecureStorage.removeItem('currentUser');
    },

    updateProfile: async (userId, updates) => {
        await new Promise(resolve => setTimeout(resolve, 500));
        
        const userIndex = AuthService.users.findIndex(u => u.id === userId);
        if (userIndex === -1) {
            throw new Error('User not found');
        }

        const allowedFields = ['fullName', 'profilePicture'];
        allowedFields.forEach(field => {
            if (updates[field] !== undefined) {
                AuthService.users[userIndex][field] = updates[field];
            }
        });

        SecureStorage.setItem('users', AuthService.users);
        
        if (AuthService.currentUser && AuthService.currentUser.id === userId) {
            AuthService.currentUser = { ...AuthService.currentUser, ...updates };
            SecureStorage.setItem('currentUser', AuthService.currentUser);
        }

        return AuthService.users[userIndex];
    },

    getPublicUsers: () => {
        return AuthService.users.map(user => ({
            id: user.id,
            fullName: user.fullName,
            profilePicture: user.profilePicture,
            online: user.online,
            lastSeen: user.lastSeen
        }));
    }
};

// Message Service
const MessageService = {
    messages: SecureStorage.getItem('messages') || {},

    sendMessage: async (fromUserId, toUserId, content, replyTo = null) => {
        await new Promise(resolve => setTimeout(resolve, 200));
        
        const conversationId = [fromUserId, toUserId].sort().join('-');
        const message = {
            id: Date.now().toString(),
            fromUserId,
            toUserId,
            content,
            timestamp: new Date().toISOString(),
            status: 'sent',
            edited: false,
            replyTo
        };

        if (!MessageService.messages[conversationId]) {
            MessageService.messages[conversationId] = [];
        }

        MessageService.messages[conversationId].push(message);
        SecureStorage.setItem('messages', MessageService.messages);

        setTimeout(() => {
            message.status = 'delivered';
            SecureStorage.setItem('messages', MessageService.messages);
        }, 1000);

        setTimeout(() => {
            message.status = 'read';
            SecureStorage.setItem('messages', MessageService.messages);
        }, 3000);

        return message;
    },

    getConversation: (userId1, userId2) => {
        const conversationId = [userId1, userId2].sort().join('-');
        return MessageService.messages[conversationId] || [];
    },

    editMessage: async (messageId, newContent, userId) => {
        await new Promise(resolve => setTimeout(resolve, 300));
        
        for (const conversationId in MessageService.messages) {
            const messageIndex = MessageService.messages[conversationId].findIndex(
                msg => msg.id === messageId && msg.fromUserId === userId
            );
            
            if (messageIndex !== -1) {
                MessageService.messages[conversationId][messageIndex].content = newContent;
                MessageService.messages[conversationId][messageIndex].edited = true;
                MessageService.messages[conversationId][messageIndex].editedAt = new Date().toISOString();
                SecureStorage.setItem('messages', MessageService.messages);
                return MessageService.messages[conversationId][messageIndex];
            }
        }
        
        throw new Error('Message not found or unauthorized');
    },

    deleteMessage: async (messageId, userId) => {
        await new Promise(resolve => setTimeout(resolve, 300));
        
        for (const conversationId in MessageService.messages) {
            const messageIndex = MessageService.messages[conversationId].findIndex(
                msg => msg.id === messageId && msg.fromUserId === userId
            );
            
            if (messageIndex !== -1) {
                MessageService.messages[conversationId].splice(messageIndex, 1);
                SecureStorage.setItem('messages', MessageService.messages);
                return true;
            }
        }
        
        throw new Error('Message not found or unauthorized');
    }
};

// File Upload Component
const FileUpload = ({ onFileSelect, currentImage, className = "" }) => {
    const [dragOver, setDragOver] = useState(false);
    const fileInputRef = useRef(null);

    const handleDragOver = (e) => {
        e.preventDefault();
        setDragOver(true);
    };

    const handleDragLeave = (e) => {
        e.preventDefault();
        setDragOver(false);
    };

    const handleDrop = (e) => {
        e.preventDefault();
        setDragOver(false);
        const files = e.dataTransfer.files;
        if (files.length > 0) {
            handleFileSelect(files[0]);
        }
    };

    const handleFileSelect = (file) => {
        if (file && file.type.startsWith('image/')) {
            const reader = new FileReader();
            reader.onload = (e) => {
                onFileSelect(e.target.result);
            };
            reader.readAsDataURL(file);
        }
    };

    return (
        <div className={className}>
            <div
                className={`file-upload-area rounded-lg p-6 text-center cursor-pointer ${
                    dragOver ? 'dragover' : ''
                }`}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
            >
                {currentImage ? (
                    <div className="space-y-3">
                        <img
                            src={currentImage}
                            alt="Profile"
                            className="w-24 h-24 rounded-full mx-auto object-cover border-4 border-white shadow-lg"
                        />
                        <p className="text-sm text-gray-600">Click or drag to change photo</p>
                    </div>
                ) : (
                    <div className="space-y-3">
                        <div className="w-24 h-24 bg-gray-200 rounded-full mx-auto flex items-center justify-center">
                            <i className="fas fa-camera text-gray-400 text-2xl"></i>
                        </div>
                        <div>
                            <p className="text-sm font-medium text-gray-700">Upload profile picture</p>
                            <p className="text-xs text-gray-500">Drag and drop or click to select</p>
                        </div>
                    </div>
                )}
            </div>
            <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => e.target.files[0] && handleFileSelect(e.target.files[0])}
                className="hidden"
            />
        </div>
    );
};
// Form Validation Utility
const ValidationUtils = {
    validateEmail: (email) => {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    },
    
    validatePassword: (password) => {
        return password.length >= 6;
    },
    
    validateName: (name) => {
        return name.trim().length >= 2;
    }
};

// Authentication Screen Component
const AuthScreen = ({ onLogin }) => {
    const [isLogin, setIsLogin] = useState(true);
    const [formData, setFormData] = useState({
        fullName: '',
        email: '',
        password: '',
        confirmPassword: '',
        profilePicture: null
    });
    const [loading, setLoading] = useState(false);
    const [errors, setErrors] = useState({});

    const validateForm = () => {
        const newErrors = {};

        if (!isLogin && !ValidationUtils.validateName(formData.fullName)) {
            newErrors.fullName = 'Full name must be at least 2 characters';
        }

        if (!ValidationUtils.validateEmail(formData.email)) {
            newErrors.email = 'Please enter a valid email address';
        }

        if (!ValidationUtils.validatePassword(formData.password)) {
            newErrors.password = 'Password must be at least 6 characters';
        }

        if (!isLogin && formData.password !== formData.confirmPassword) {
            newErrors.confirmPassword = 'Passwords do not match';
        }

        if (!isLogin && !formData.profilePicture) {
            newErrors.profilePicture = 'Please upload a profile picture';
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        
        if (!validateForm()) return;

        setLoading(true);
        setErrors({});

        try {
            if (isLogin) {
                const user = await AuthService.login(formData.email, formData.password);
                onLogin(user);
            } else {
                const user = await AuthService.register(formData);
                onLogin(user);
            }
        } catch (error) {
            setErrors({ submit: error.message });
        } finally {
            setLoading(false);
        }
    };

    const handleInputChange = (field, value) => {
        setFormData(prev => ({ ...prev, [field]: value }));
        if (errors[field]) {
            setErrors(prev => ({ ...prev, [field]: '' }));
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 p-4">
            <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden">
                <div className="p-8">
                    <div className="text-center mb-8">
                        <div className="w-20 h-20 bg-gradient-to-r from-blue-500 to-indigo-600 rounded-full flex items-center justify-center mx-auto mb-4 shadow-lg">
                            <i className="fas fa-shield-alt text-white text-2xl"></i>
                        </div>
                        <h1 className="text-3xl font-bold text-gray-900">SecureChat</h1>
                        <p className="text-gray-600 mt-2">
                            {isLogin ? 'Welcome back!' : 'Create your secure account'}
                        </p>
                    </div>

                    {errors.submit && (
                        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
                            <p className="text-red-600 text-sm">{errors.submit}</p>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-4">
                        {!isLogin && (
                            <>
                                <FileUpload
                                    onFileSelect={(image) => handleInputChange('profilePicture', image)}
                                    currentImage={formData.profilePicture}
                                    className="mb-6"
                                />
                                {errors.profilePicture && (
                                    <p className="text-red-500 text-sm text-center">{errors.profilePicture}</p>
                                )}

                                <div>
                                    <input
                                        type="text"
                                        placeholder="Full Name"
                                        className={`w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all ${
                                            errors.fullName ? 'border-red-300' : 'border-gray-300'
                                        }`}
                                        value={formData.fullName}
                                        onChange={(e) => handleInputChange('fullName', e.target.value)}
                                    />
                                    {errors.fullName && (
                                        <p className="text-red-500 text-sm mt-1">{errors.fullName}</p>
                                    )}
                                </div>
                            </>
                        )}

                        <div>
                            <input
                                type="email"
                                placeholder="Email Address"
                                className={`w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all ${
                                    errors.email ? 'border-red-300' : 'border-gray-300'
                                }`}
                                value={formData.email}
                                onChange={(e) => handleInputChange('email', e.target.value)}
                            />
                            {errors.email && (
                                <p className="text-red-500 text-sm mt-1">{errors.email}</p>
                            )}
                        </div>

                        <div>
                            <input
                                type="password"
                                placeholder="Password"
                                className={`w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all ${
                                    errors.password ? 'border-red-300' : 'border-gray-300'
                                }`}
                                value={formData.password}
                                onChange={(e) => handleInputChange('password', e.target.value)}
                            />
                            {errors.password && (
                                <p className="text-red-500 text-sm mt-1">{errors.password}</p>
                            )}
                        </div>

                        {!isLogin && (
                            <div>
                                <input
                                    type="password"
                                    placeholder="Confirm Password"
                                    className={`w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all ${
                                        errors.confirmPassword ? 'border-red-300' : 'border-gray-300'
                                    }`}
                                    value={formData.confirmPassword}
                                    onChange={(e) => handleInputChange('confirmPassword', e.target.value)}
                                />
                                {errors.confirmPassword && (
                                    <p className="text-red-500 text-sm mt-1">{errors.confirmPassword}</p>
                                )}
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full bg-gradient-to-r from-blue-500 to-indigo-600 text-white py-3 rounded-lg font-semibold hover:from-blue-600 hover:to-indigo-700 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg"
                        >
                            {loading ? (
                                <div className="flex items-center justify-center">
                                    <i className="fas fa-spinner fa-spin mr-2"></i>
                                    {isLogin ? 'Signing In...' : 'Creating Account...'}
                                </div>
                            ) : (
                                isLogin ? 'Sign In' : 'Create Account'
                            )}
                        </button>
                    </form>

                    <div className="mt-6 text-center">
                        <button
                            onClick={() => {
                                setIsLogin(!isLogin);
                                setFormData({
                                    fullName: '',
                                    email: '',
                                    password: '',
                                    confirmPassword: '',
                                    profilePicture: null
                                });
                                setErrors({});
                            }}
                            className="text-blue-600 hover:text-blue-700 font-medium transition-colors"
                        >
                            {isLogin 
                                ? "Don't have an account? Create one" 
                                : "Already have an account? Sign in"
                            }
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
// User List Component
const UserList = ({ users, selectedUser, onSelectUser, currentUser, searchTerm, onSearchChange, onProfileClick, onLogout, isMobileOpen, onMobileClose }) => {
    const filteredUsers = users.filter(user => 
        user.id !== currentUser.id && 
        user.fullName.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <>
            {/* Mobile overlay */}
            <div 
                className={`mobile-overlay ${isMobileOpen ? 'open' : ''} md:hidden`}
                onClick={onMobileClose}
            ></div>
            
            <div className={`w-full md:w-80 bg-white border-r border-gray-200 flex flex-col h-full mobile-sidebar ${isMobileOpen ? 'open' : ''} md:relative md:transform-none`}>
                {/* Header */}
                <div className="p-4 border-b border-gray-200 bg-gradient-to-r from-blue-50 to-indigo-50">
                    <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center space-x-2">
                            <button
                                onClick={onMobileClose}
                                className="md:hidden p-2 text-gray-500 hover:text-gray-700 transition-colors touch-target"
                            >
                                <i className="fas fa-times text-lg"></i>
                            </button>
                            <h2 className="text-xl font-semibold text-gray-900">Messages</h2>
                        </div>
                        <div className="flex items-center space-x-2">
                            <button
                                onClick={() => onProfileClick(currentUser, true)}
                                className="flex items-center space-x-2 hover:bg-white hover:bg-opacity-50 rounded-lg p-2 transition-colors touch-target"
                            >
                                <img 
                                    src={currentUser.profilePicture} 
                                    alt={currentUser.fullName} 
                                    className="w-8 h-8 rounded-full object-cover border-2 border-white shadow-sm" 
                                />
                                <span className="text-sm font-medium text-gray-700 hidden sm:block">
                                    {currentUser.fullName.split(' ')[0]}
                                </span>
                            </button>
                            <button
                                onClick={onLogout}
                                className="text-gray-500 hover:text-red-500 transition-colors p-2 touch-target"
                                title="Logout"
                            >
                                <i className="fas fa-sign-out-alt"></i>
                            </button>
                        </div>
                    </div>
                    
                    {/* Search */}
                    <div className="relative">
                        <i className="fas fa-search absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400"></i>
                        <input
                            type="text"
                            placeholder="Search users..."
                            className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white text-base"
                            value={searchTerm}
                            onChange={(e) => onSearchChange(e.target.value)}
                        />
                    </div>
                </div>

                {/* Users List */}
                <div className="flex-1 overflow-y-auto scrollbar-hide">
                    {filteredUsers.length === 0 ? (
                        <div className="p-8 text-center">
                            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                                <i className="fas fa-users text-gray-400 text-xl"></i>
                            </div>
                            <p className="text-gray-500">
                                {searchTerm ? 'No users found' : 'No other users online'}
                            </p>
                        </div>
                    ) : (
                        filteredUsers.map(user => (
                            <div
                                key={user.id}
                                onClick={() => {
                                    onSelectUser(user);
                                    onMobileClose();
                                }}
                                className={`p-4 border-b border-gray-100 cursor-pointer hover:bg-gray-50 transition-all duration-200 touch-target ${
                                    selectedUser?.id === user.id ? 'bg-blue-50 border-blue-200 shadow-sm' : ''
                                }`}
                            >
                                <div className="flex items-center space-x-3">
                                    <div className="relative">
                                        <img 
                                            src={user.profilePicture} 
                                            alt={user.fullName} 
                                            className="w-12 h-12 rounded-full object-cover border-2 border-gray-200" 
                                        />
                                        <div className={`absolute bottom-0 right-0 w-4 h-4 rounded-full border-2 border-white shadow-sm ${
                                            user.online ? 'bg-green-500' : 'bg-gray-400'
                                        }`}></div>
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="font-medium text-gray-900 truncate">{user.fullName}</p>
                                        <p className="text-sm text-gray-500">
                                            {user.online ? (
                                                <span className="text-green-600 font-medium">Online</span>
                                            ) : (
                                                `Last seen ${new Date(user.lastSeen).toLocaleDateString()}`
                                            )}
                                        </p>
                                    </div>
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            onProfileClick(user, false);
                                        }}
                                        className="text-gray-400 hover:text-gray-600 transition-colors p-2 touch-target"
                                    >
                                        <i className="fas fa-info-circle"></i>
                                    </button>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </>
    );
};
// Message Component
const Message = ({ message, isOwn, onEdit, onDelete, onReply, users }) => {
    const [isEditing, setIsEditing] = useState(false);
    const [editText, setEditText] = useState(message.content);
    const [showActions, setShowActions] = useState(false);

    const sender = users.find(u => u.id === message.fromUserId);

    const handleEdit = async () => {
        if (editText.trim() && editText !== message.content) {
            await onEdit(message.id, editText.trim());
        }
        setIsEditing(false);
    };

    const formatTime = (timestamp) => {
        const date = new Date(timestamp);
        const now = new Date();
        const diffInHours = (now - date) / (1000 * 60 * 60);
        
        if (diffInHours < 24) {
            return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        } else {
            return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
        }
    };

    const getStatusIcon = (status) => {
        switch (status) {
            case 'sent': return <i className="fas fa-check text-gray-400 text-xs"></i>;
            case 'delivered': return <i className="fas fa-check-double text-gray-400 text-xs"></i>;
            case 'read': return <i className="fas fa-check-double text-blue-500 text-xs"></i>;
            default: return null;
        }
    };

    return (
        <div className={`flex ${isOwn ? 'justify-end' : 'justify-start'} mb-4 group message-animation`}>
            <div className={`max-w-xs lg:max-w-md ${isOwn ? 'order-2' : 'order-1'}`}>
                {/* Reply indicator */}
                {message.replyTo && (
                    <div className={`text-xs text-gray-500 mb-1 ${isOwn ? 'text-right' : 'text-left'}`}>
                        <i className="fas fa-reply mr-1"></i>
                        Replying to: {message.replyTo.content.substring(0, 30)}...
                    </div>
                )}

                <div
                    className={`px-4 py-3 rounded-2xl shadow-sm message-bubble ${
                        isOwn 
                            ? 'bg-gradient-to-r from-blue-500 to-indigo-600 text-white' 
                            : 'bg-gray-100 text-gray-900'
                    } relative`}
                    onMouseEnter={() => setShowActions(true)}
                    onMouseLeave={() => setShowActions(false)}
                >
                    {isEditing ? (
                        <div className="space-y-2">
                            <textarea
                                value={editText}
                                onChange={(e) => setEditText(e.target.value)}
                                className="w-full bg-transparent border-b border-white/30 text-white placeholder-white/70 focus:outline-none resize-none"
                                onKeyPress={(e) => {
                                    if (e.key === 'Enter' && !e.shiftKey) {
                                        e.preventDefault();
                                        handleEdit();
                                    }
                                }}
                                rows="2"
                            />
                            <div className="flex space-x-2">
                                <button 
                                    onClick={handleEdit} 
                                    className="text-xs text-white/80 hover:text-white transition-colors"
                                >
                                    <i className="fas fa-check mr-1"></i>Save
                                </button>
                                <button 
                                    onClick={() => {
                                        setIsEditing(false);
                                        setEditText(message.content);
                                    }} 
                                    className="text-xs text-white/80 hover:text-white transition-colors"
                                >
                                    <i className="fas fa-times mr-1"></i>Cancel
                                </button>
                            </div>
                        </div>
                    ) : (
                        <>
                            <p className="text-sm leading-relaxed">{message.content}</p>
                            {message.edited && (
                                <span className={`text-xs ${isOwn ? 'text-white/70' : 'text-gray-500'} italic block mt-1`}>
                                    (edited)
                                </span>
                            )}
                        </>
                    )}

                    {/* Action buttons */}
                    {showActions && !isEditing && (
                        <div className="absolute -top-10 right-0 bg-white rounded-lg shadow-lg border p-1 flex space-x-1 z-10">
                            <button
                                onClick={() => onReply(message)}
                                className="p-2 hover:bg-gray-100 rounded text-gray-600 text-xs transition-colors"
                                title="Reply"
                            >
                                <i className="fas fa-reply"></i>
                            </button>
                            {isOwn && (
                                <>
                                    <button
                                        onClick={() => setIsEditing(true)}
                                        className="p-2 hover:bg-gray-100 rounded text-gray-600 text-xs transition-colors"
                                        title="Edit"
                                    >
                                        <i className="fas fa-edit"></i>
                                    </button>
                                    <button
                                        onClick={() => onDelete(message.id)}
                                        className="p-2 hover:bg-gray-100 rounded text-red-600 text-xs transition-colors"
                                        title="Delete"
                                    >
                                        <i className="fas fa-trash"></i>
                                    </button>
                                </>
                            )}
                        </div>
                    )}
                </div>

                {/* Message info */}
                <div className={`flex items-center mt-1 space-x-1 ${isOwn ? 'justify-end' : 'justify-start'}`}>
                    <span className="text-xs text-gray-500">{formatTime(message.timestamp)}</span>
                    {isOwn && getStatusIcon(message.status)}
                </div>
            </div>
        </div>
    );
};
// Emoji Panel Component
const EmojiPanel = ({ isOpen, onClose, onEmojiSelect }) => {
    const emojiCategories = {
        'Smileys & People': [
            '😀', '😃', '😄', '😁', '😆', '😅', '😂', '🤣', '😊', '😇',
            '🙂', '🙃', '😉', '😌', '😍', '🥰', '😘', '😗', '😙', '😚',
            '😋', '😛', '😝', '😜', '🤪', '🤨', '🧐', '🤓', '😎', '🤩',
            '🥳', '😏', '😒', '😞', '😔', '😟', '😕', '🙁', '☹️', '😣',
            '😖', '😫', '😩', '🥺', '😢', '😭', '😤', '😠', '😡', '🤬',
            '🤯', '😳', '🥵', '🥶', '😱', '😨', '😰', '😥', '😓', '🤗',
            '🤔', '🤭', '🤫', '🤥', '😶', '😐', '😑', '😬', '🙄', '😯',
            '😦', '😧', '😮', '😲', '🥱', '😴', '🤤', '😪', '😵', '🤐'
        ],
        'Animals & Nature': [
            '🐶', '🐱', '🐭', '🐹', '🐰', '🦊', '🐻', '🐼', '🐨', '🐯',
            '🦁', '🐮', '🐷', '🐽', '🐸', '🐵', '🙈', '🙉', '🙊', '🐒',
            '🐔', '🐧', '🐦', '🐤', '🐣', '🐥', '🦆', '🦅', '🦉', '🦇',
            '🐺', '🐗', '🐴', '🦄', '🐝', '🐛', '🦋', '🐌', '🐞', '🐜',
            '🦟', '🦗', '🕷️', '🕸️', '🦂', '🐢', '🐍', '🦎', '🦖', '🦕',
            '🐙', '🦑', '🦐', '🦞', '🦀', '🐡', '🐠', '🐟', '🐬', '🐳'
        ],
        'Food & Drink': [
            '🍎', '🍐', '🍊', '🍋', '🍌', '🍉', '🍇', '🍓', '🫐', '🍈',
            '🍒', '🍑', '🥭', '🍍', '🥥', '🥝', '🍅', '🍆', '🥑', '🥦',
            '🥬', '🥒', '🌶️', '🫑', '🌽', '🥕', '🫒', '🧄', '🧅', '🥔',
            '🍠', '🥐', '🥖', '🍞', '🥨', '🥯', '🧀', '🥚', '🍳', '🧈',
            '🥞', '🧇', '🥓', '🥩', '🍗', '🍖', '🦴', '🌭', '🍔', '🍟',
            '🍕', '🥪', '🥙', '🧆', '🌮', '🌯', '🫔', '🥗', '🥘', '🫕'
        ],
        'Activities': [
            '⚽', '🏀', '🏈', '⚾', '🥎', '🎾', '🏐', '🏉', '🥏', '🎱',
            '🪀', '🏓', '🏸', '🏒', '🏑', '🥍', '🏏', '🪃', '🥅', '⛳',
            '🪁', '🏹', '🎣', '🤿', '🥊', '🥋', '🎽', '🛹', '🛼', '🛷',
            '⛸️', '🥌', '🎿', '⛷️', '🏂', '🪂', '🏋️', '🤼', '🤸', '⛹️',
            '🤺', '🤾', '🏌️', '🏇', '🧘', '🏄', '🏊', '🤽', '🚣', '🧗'
        ],
        'Objects': [
            '⌚', '📱', '📲', '💻', '⌨️', '🖥️', '🖨️', '🖱️', '🖲️', '🕹️',
            '🗜️', '💽', '💾', '💿', '📀', '📼', '📷', '📸', '📹', '🎥',
            '📽️', '🎞️', '📞', '☎️', '📟', '📠', '📺', '📻', '🎙️', '🎚️',
            '🎛️', '🧭', '⏱️', '⏲️', '⏰', '🕰️', '⌛', '⏳', '📡', '🔋',
            '🔌', '💡', '🔦', '🕯️', '🪔', '🧯', '🛢️', '💸', '💵', '💴'
        ],
        'Symbols': [
            '❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '🤎', '💔',
            '❣️', '💕', '💞', '💓', '💗', '💖', '💘', '💝', '💟', '☮️',
            '✝️', '☪️', '🕉️', '☸️', '✡️', '🔯', '🕎', '☯️', '☦️', '🛐',
            '⛎', '♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐',
            '♑', '♒', '♓', '🆔', '⚛️', '🉑', '☢️', '☣️', '📴', '📳'
        ]
    };

    const [activeCategory, setActiveCategory] = useState('Smileys & People');

    if (!isOpen) return null;

    return (
        <div className="absolute bottom-full left-0 right-0 mb-2 bg-white border border-gray-200 rounded-2xl shadow-xl z-50 max-h-80 overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between p-3 border-b border-gray-200">
                <h3 className="font-medium text-gray-900">Emojis</h3>
                <button
                    onClick={onClose}
                    className="p-1 hover:bg-gray-100 rounded-full transition-colors"
                >
                    <i className="fas fa-times text-gray-500 text-sm"></i>
                </button>
            </div>

            {/* Category Tabs */}
            <div className="flex overflow-x-auto scrollbar-hide border-b border-gray-200">
                {Object.keys(emojiCategories).map(category => (
                    <button
                        key={category}
                        onClick={() => setActiveCategory(category)}
                        className={`px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                            activeCategory === category
                                ? 'text-blue-600 border-b-2 border-blue-600'
                                : 'text-gray-600 hover:text-gray-900'
                        }`}
                    >
                        {category.split(' ')[0]}
                    </button>
                ))}
            </div>

            {/* Emoji Grid */}
            <div className="p-2 max-h-48 overflow-y-auto scrollbar-hide">
                <div className="grid grid-cols-8 gap-1">
                    {emojiCategories[activeCategory].map((emoji, index) => (
                        <button
                            key={index}
                            onClick={() => onEmojiSelect(emoji)}
                            className="w-8 h-8 flex items-center justify-center text-lg hover:bg-gray-100 rounded transition-colors"
                        >
                            {emoji}
                        </button>
                    ))}
                </div>
            </div>
        </div>
    );
};
const ChatWindow = ({ selectedUser, messages, onSendMessage, onEditMessage, onDeleteMessage, currentUser, users, onMobileMenuOpen }) => {
    const [newMessage, setNewMessage] = useState('');
    const [replyTo, setReplyTo] = useState(null);
    const [isTyping, setIsTyping] = useState(false);
    const [showEmojiPanel, setShowEmojiPanel] = useState(false);
    const messagesEndRef = useRef(null);
    const inputRef = useRef(null);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    useEffect(() => {
        if (selectedUser) {
            inputRef.current?.focus();
        }
    }, [selectedUser]);

    // Close emoji panel when clicking outside
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (showEmojiPanel && !event.target.closest('.emoji-container')) {
                setShowEmojiPanel(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [showEmojiPanel]);

    const handleSend = async (e) => {
        e.preventDefault();
        if (newMessage.trim() && selectedUser) {
            setIsTyping(true);
            await onSendMessage(newMessage.trim(), replyTo);
            setNewMessage('');
            setReplyTo(null);
            setIsTyping(false);
            setShowEmojiPanel(false);
        }
    };

    const handleReply = (message) => {
        setReplyTo(message);
        inputRef.current?.focus();
    };

    const handleKeyPress = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend(e);
        }
    };

    const handleEmojiSelect = (emoji) => {
        const textarea = inputRef.current;
        if (textarea) {
            const start = textarea.selectionStart;
            const end = textarea.selectionEnd;
            const newText = newMessage.slice(0, start) + emoji + newMessage.slice(end);
            setNewMessage(newText);
            
            // Set cursor position after emoji
            setTimeout(() => {
                textarea.selectionStart = textarea.selectionEnd = start + emoji.length;
                textarea.focus();
            }, 0);
        }
    };

    const isUserOnline = (user) => {
        if (!user) return false;
        // Current user is always online
        if (user.id === currentUser?.id) return true;
        // Check other users' online status
        const userData = users.find(u => u.id === user.id);
        return userData?.online || false;
    };

    if (!selectedUser) {
        return (
            <div className="flex-1 flex flex-col bg-gradient-to-br from-gray-50 to-gray-100">
                {/* Mobile header for empty state */}
                <div className="md:hidden p-4 bg-white border-b border-gray-200 mobile-chat-header">
                    <div className="flex items-center space-x-3">
                        <button
                            onClick={onMobileMenuOpen}
                            className="p-2 text-gray-500 hover:text-gray-700 transition-colors touch-target"
                        >
                            <i className="fas fa-bars text-lg"></i>
                        </button>
                        <h1 className="text-lg font-semibold text-gray-900">SecureChat</h1>
                    </div>
                </div>
                
                <div className="flex-1 flex items-center justify-center p-4">
                    <div className="text-center max-w-md">
                        <div className="w-24 h-24 md:w-32 md:h-32 bg-gradient-to-r from-blue-100 to-indigo-100 rounded-full flex items-center justify-center mx-auto mb-6 shadow-lg">
                            <i className="fas fa-comments text-blue-500 text-3xl md:text-4xl"></i>
                        </div>
                        <h3 className="text-xl md:text-2xl font-semibold text-gray-900 mb-3">Welcome to SecureChat</h3>
                        <p className="text-gray-600 leading-relaxed text-sm md:text-base">
                            Select a user from the sidebar to start a secure, private conversation. 
                            Your messages are protected and only visible to you and your chat partner.
                        </p>
                        <button
                            onClick={onMobileMenuOpen}
                            className="md:hidden mt-6 bg-blue-500 text-white px-6 py-3 rounded-lg font-medium hover:bg-blue-600 transition-colors touch-target"
                        >
                            Browse Users
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="flex-1 flex flex-col bg-white">
            {/* Chat Header */}
            <div className="p-3 md:p-4 border-b border-gray-200 bg-gradient-to-r from-white to-gray-50 shadow-sm mobile-chat-header">
                <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                        <button
                            onClick={onMobileMenuOpen}
                            className="md:hidden p-2 text-gray-500 hover:text-gray-700 transition-colors touch-target"
                        >
                            <i className="fas fa-arrow-left text-lg"></i>
                        </button>
                        <div className="relative">
                            <img 
                                src={selectedUser.profilePicture} 
                                alt={selectedUser.fullName} 
                                className="w-10 h-10 md:w-12 md:h-12 rounded-full object-cover border-2 border-gray-200 shadow-sm" 
                            />
                            {/* Online Status Indicator */}
                            {isUserOnline(selectedUser) && (
                                <div className="absolute bottom-0 right-0 w-3 h-3 md:w-4 md:h-4 bg-green-500 rounded-full border-2 border-white shadow-sm animate-pulse"></div>
                            )}
                        </div>
                        <div>
                            <h3 className="font-semibold text-gray-900 text-base md:text-lg">{selectedUser.fullName}</h3>
                            <p className="text-xs md:text-sm text-gray-500">
                                {isUserOnline(selectedUser) ? (
                                    <span className="text-green-600 font-medium flex items-center">
                                        <div className="w-2 h-2 bg-green-500 rounded-full mr-1 animate-pulse"></div>
                                        Active now
                                    </span>
                                ) : (
                                    `Last seen ${new Date(selectedUser.lastSeen).toLocaleDateString()}`
                                )}
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-3 md:p-4 space-y-2 scrollbar-hide bg-gradient-to-b from-gray-50/30 to-white">
                {messages.length === 0 ? (
                    <div className="flex items-center justify-center h-full">
                        <div className="text-center">
                            <div className="w-16 h-16 md:w-20 md:h-20 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                                <i className="fas fa-comment-dots text-gray-400 text-xl md:text-2xl"></i>
                            </div>
                            <p className="text-gray-500 text-sm md:text-base">Start your conversation with {selectedUser.fullName}</p>
                            <p className="text-xs md:text-sm text-gray-400 mt-1">Send a message to get started</p>
                        </div>
                    </div>
                ) : (
                    <>
                        {messages.map(message => (
                            <Message
                                key={message.id}
                                message={message}
                                isOwn={message.fromUserId === currentUser.id}
                                onEdit={onEditMessage}
                                onDelete={onDeleteMessage}
                                onReply={handleReply}
                                users={users}
                            />
                        ))}
                        {isTyping && (
                            <div className="flex justify-start mb-4">
                                <div className="bg-gray-100 px-4 py-2 rounded-2xl">
                                    <div className="typing-indicator flex space-x-1">
                                        <div className="w-2 h-2 bg-gray-400 rounded-full"></div>
                                        <div className="w-2 h-2 bg-gray-400 rounded-full"></div>
                                        <div className="w-2 h-2 bg-gray-400 rounded-full"></div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </>
                )}
                <div ref={messagesEndRef} />
            </div>

            {/* Reply Preview */}
            {replyTo && (
                <div className="px-3 md:px-4 py-2 md:py-3 bg-blue-50 border-t border-blue-200">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                            <i className="fas fa-reply text-blue-500"></i>
                            <div className="min-w-0 flex-1">
                                <p className="text-sm font-medium text-blue-700">
                                    Replying to {replyTo.fromUserId === currentUser.id ? 'yourself' : selectedUser.fullName}
                                </p>
                                <p className="text-sm text-blue-600 truncate">
                                    {replyTo.content}
                                </p>
                            </div>
                        </div>
                        <button 
                            onClick={() => setReplyTo(null)} 
                            className="text-blue-400 hover:text-blue-600 transition-colors p-1 touch-target"
                        >
                            <i className="fas fa-times"></i>
                        </button>
                    </div>
                </div>
            )}

            {/* Message Input */}
            <div className="p-3 md:p-4 border-t border-gray-200 bg-white mobile-input-container emoji-container relative">
                {/* Emoji Panel */}
                <EmojiPanel
                    isOpen={showEmojiPanel}
                    onClose={() => setShowEmojiPanel(false)}
                    onEmojiSelect={handleEmojiSelect}
                />
                
                <form onSubmit={handleSend} className="flex items-end space-x-2 md:space-x-3">
                    <div className="flex-1 relative">
                        <textarea
                            ref={inputRef}
                            value={newMessage}
                            onChange={(e) => setNewMessage(e.target.value)}
                            onKeyPress={handleKeyPress}
                            placeholder={`Message ${selectedUser.fullName}...`}
                            className="w-full px-3 md:px-4 py-2 md:py-3 pr-12 border border-gray-300 rounded-2xl focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none max-h-32 scrollbar-hide text-base"
                            rows="1"
                            style={{ minHeight: '44px' }}
                        />
                        {/* Emoji Button */}
                        <button
                            type="button"
                            onClick={() => setShowEmojiPanel(!showEmojiPanel)}
                            className={`absolute right-3 bottom-3 p-1 rounded-full transition-colors touch-target ${
                                showEmojiPanel ? 'text-blue-500 bg-blue-50' : 'text-gray-400 hover:text-gray-600'
                            }`}
                        >
                            <i className="fas fa-smile text-lg"></i>
                        </button>
                    </div>
                    <button
                        type="submit"
                        disabled={!newMessage.trim() || isTyping}
                        className="w-11 h-11 md:w-12 md:h-12 bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-full hover:from-blue-600 hover:to-indigo-700 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center shadow-lg hover:shadow-xl touch-target"
                    >
                        {isTyping ? (
                            <i className="fas fa-spinner fa-spin text-sm"></i>
                        ) : (
                            <i className="fas fa-paper-plane text-sm"></i>
                        )}
                    </button>
                </form>
                <div className="flex items-center justify-between mt-2">
                    <p className="text-xs text-gray-400 hidden md:block">
                        Press Enter to send, Shift+Enter for new line
                    </p>
                </div>
            </div>
        </div>
    );
};
// User Profile Modal Component
const UserProfileModal = ({ user, isOpen, onClose, onUpdate, isOwnProfile }) => {
    const [editMode, setEditMode] = useState(false);
    const [formData, setFormData] = useState({
        fullName: user?.fullName || '',
        profilePicture: user?.profilePicture || null
    });
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (user) {
            setFormData({
                fullName: user.fullName,
                profilePicture: user.profilePicture
            });
        }
    }, [user]);

    const handleUpdate = async () => {
        if (!user || !isOwnProfile) return;

        setLoading(true);
        try {
            await AuthService.updateProfile(user.id, formData);
            onUpdate(formData);
            setEditMode(false);
        } catch (error) {
            console.error('Profile update failed:', error);
        } finally {
            setLoading(false);
        }
    };

    if (!isOpen || !user) return null;

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-2xl max-w-md w-full p-4 md:p-6 max-h-screen overflow-y-auto">
                <div className="flex justify-between items-center mb-4 md:mb-6">
                    <h2 className="text-lg md:text-xl font-semibold text-gray-900">
                        {isOwnProfile ? 'Your Profile' : `${user.fullName}'s Profile`}
                    </h2>
                    <button
                        onClick={onClose}
                        className="text-gray-400 hover:text-gray-600 transition-colors p-2 touch-target"
                    >
                        <i className="fas fa-times text-lg md:text-xl"></i>
                    </button>
                </div>

                <div className="text-center space-y-4">
                    {editMode && isOwnProfile ? (
                        <FileUpload
                            onFileSelect={(image) => setFormData(prev => ({ ...prev, profilePicture: image }))}
                            currentImage={formData.profilePicture}
                        />
                    ) : (
                        <img
                            src={user.profilePicture}
                            alt={user.fullName}
                            className="w-24 h-24 md:w-32 md:h-32 rounded-full mx-auto object-cover border-4 border-gray-200 shadow-lg"
                        />
                    )}

                    {editMode && isOwnProfile ? (
                        <input
                            type="text"
                            value={formData.fullName}
                            onChange={(e) => setFormData(prev => ({ ...prev, fullName: e.target.value }))}
                            className="text-lg md:text-xl font-semibold text-center w-full border-b-2 border-gray-300 focus:border-blue-500 outline-none py-2"
                        />
                    ) : (
                        <h3 className="text-lg md:text-xl font-semibold text-gray-900">{user.fullName}</h3>
                    )}

                    <div className="flex items-center justify-center space-x-2">
                        <div className={`w-3 h-3 rounded-full ${user.online ? 'bg-green-500' : 'bg-gray-400'}`}></div>
                        <span className="text-sm text-gray-600">
                            {user.online ? 'Online' : `Last seen ${new Date(user.lastSeen).toLocaleDateString()}`}
                        </span>
                    </div>

                    {isOwnProfile && (
                        <div className="flex flex-col sm:flex-row space-y-2 sm:space-y-0 sm:space-x-3 mt-6">
                            {editMode ? (
                                <>
                                    <button
                                        onClick={handleUpdate}
                                        disabled={loading}
                                        className="flex-1 bg-blue-500 text-white py-3 rounded-lg hover:bg-blue-600 transition-colors disabled:opacity-50 touch-target"
                                    >
                                        {loading ? <i className="fas fa-spinner fa-spin"></i> : 'Save Changes'}
                                    </button>
                                    <button
                                        onClick={() => setEditMode(false)}
                                        className="flex-1 bg-gray-500 text-white py-3 rounded-lg hover:bg-gray-600 transition-colors touch-target"
                                    >
                                        Cancel
                                    </button>
                                </>
                            ) : (
                                <button
                                    onClick={() => setEditMode(true)}
                                    className="w-full bg-blue-500 text-white py-3 rounded-lg hover:bg-blue-600 transition-colors touch-target"
                                >
                                    Edit Profile
                                </button>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

// Main App Component
const App = () => {
    const [currentUser, setCurrentUser] = useState(AuthService.currentUser);
    const [selectedUser, setSelectedUser] = useState(null);
    const [messages, setMessages] = useState({});
    const [searchTerm, setSearchTerm] = useState('');
    const [users, setUsers] = useState([]);
    const [profileModal, setProfileModal] = useState({ isOpen: false, user: null, isOwnProfile: false });
    const [loading, setLoading] = useState(true);
    const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

    // Load initial data
    useEffect(() => {
        const loadData = async () => {
            try {
                // Ensure current user is marked as online
                if (currentUser) {
                    const userIndex = AuthService.users.findIndex(u => u.id === currentUser.id);
                    if (userIndex !== -1) {
                        AuthService.users[userIndex].online = true;
                        AuthService.users[userIndex].lastSeen = new Date().toISOString();
                        SecureStorage.setItem('users', AuthService.users);
                    }
                }

                const publicUsers = AuthService.getPublicUsers();
                // Mark current user as online in the public users list
                const updatedUsers = publicUsers.map(user => 
                    user.id === currentUser?.id ? { ...user, online: true } : user
                );
                setUsers(updatedUsers);

                if (currentUser) {
                    const allMessages = {};
                    updatedUsers.forEach(user => {
                        if (user.id !== currentUser.id) {
                            allMessages[user.id] = MessageService.getConversation(currentUser.id, user.id);
                        }
                    });
                    setMessages(allMessages);
                }
            } catch (error) {
                console.error('Failed to load data:', error);
            } finally {
                setLoading(false);
            }
        };

        loadData();
    }, [currentUser]);

    // Auto-refresh user status and messages
    useEffect(() => {
        if (!currentUser) return;

        const interval = setInterval(() => {
            // Keep current user online
            const userIndex = AuthService.users.findIndex(u => u.id === currentUser.id);
            if (userIndex !== -1) {
                AuthService.users[userIndex].online = true;
                AuthService.users[userIndex].lastSeen = new Date().toISOString();
                SecureStorage.setItem('users', AuthService.users);
            }

            const publicUsers = AuthService.getPublicUsers();
            // Ensure current user shows as online
            const updatedUsers = publicUsers.map(user => 
                user.id === currentUser.id ? { ...user, online: true } : user
            );
            setUsers(updatedUsers);

            const allMessages = {};
            updatedUsers.forEach(user => {
                if (user.id !== currentUser.id) {
                    allMessages[user.id] = MessageService.getConversation(currentUser.id, user.id);
                }
            });
            setMessages(allMessages);
        }, 5000);

        return () => clearInterval(interval);
    }, [currentUser]);

    // Close mobile sidebar when screen size changes
    useEffect(() => {
        const handleResize = () => {
            if (window.innerWidth >= 768) {
                setIsMobileSidebarOpen(false);
            }
        };

        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    const handleLogin = (user) => {
        setCurrentUser(user);
    };

    const handleLogout = () => {
        AuthService.logout();
        setCurrentUser(null);
        setSelectedUser(null);
        setMessages({});
        setUsers([]);
        setSearchTerm('');
        setProfileModal({ isOpen: false, user: null, isOwnProfile: false });
        setIsMobileSidebarOpen(false);
    };

    const handleSelectUser = (user) => {
        setSelectedUser(user);
        setIsMobileSidebarOpen(false);
    };

    const handleMobileMenuOpen = () => {
        setIsMobileSidebarOpen(true);
    };

    const handleMobileMenuClose = () => {
        setIsMobileSidebarOpen(false);
    };

    const handleSendMessage = async (content, replyTo = null) => {
        if (!selectedUser || !currentUser) return;

        try {
            const message = await MessageService.sendMessage(
                currentUser.id, 
                selectedUser.id, 
                content, 
                replyTo
            );

            setMessages(prev => ({
                ...prev,
                [selectedUser.id]: [...(prev[selectedUser.id] || []), message]
            }));

            // Simulate auto-reply for demo (20% chance)
            if (Math.random() < 0.2) {
                setTimeout(async () => {
                    const autoReply = await MessageService.sendMessage(
                        selectedUser.id,
                        currentUser.id,
                        getRandomReply(),
                        null
                    );

                    setMessages(prev => ({
                        ...prev,
                        [selectedUser.id]: [...(prev[selectedUser.id] || []), autoReply]
                    }));
                }, 2000 + Math.random() * 3000);
            }
        } catch (error) {
            console.error('Failed to send message:', error);
        }
    };

    const getRandomReply = () => {
        const replies = [
            "That's interesting! 🤔",
            "I see what you mean.",
            "Thanks for letting me know! 👍",
            "Sounds good to me.",
            "I'll think about it.",
            "Great idea! 💡",
            "Let me get back to you on that.",
            "Perfect timing! ⏰",
            "Absolutely!",
            "I agree with you.",
            "That makes sense.",
            "Good point!"
        ];
        return replies[Math.floor(Math.random() * replies.length)];
    };

    const handleEditMessage = async (messageId, newContent) => {
        if (!selectedUser || !currentUser) return;

        try {
            await MessageService.editMessage(messageId, newContent, currentUser.id);
            
            setMessages(prev => ({
                ...prev,
                [selectedUser.id]: prev[selectedUser.id].map(msg =>
                    msg.id === messageId ? { ...msg, content: newContent, edited: true } : msg
                )
            }));
        } catch (error) {
            console.error('Failed to edit message:', error);
        }
    };

    const handleDeleteMessage = async (messageId) => {
        if (!selectedUser || !currentUser) return;

        try {
            await MessageService.deleteMessage(messageId, currentUser.id);
            
            setMessages(prev => ({
                ...prev,
                [selectedUser.id]: prev[selectedUser.id].filter(msg => msg.id !== messageId)
            }));
        } catch (error) {
            console.error('Failed to delete message:', error);
        }
    };

    const handleProfileClick = (user, isOwnProfile) => {
        setProfileModal({ isOpen: true, user, isOwnProfile });
    };

    const handleProfileUpdate = (updates) => {
        if (profileModal.isOwnProfile) {
            setCurrentUser(prev => ({ ...prev, ...updates }));
            setUsers(prev => prev.map(user => 
                user.id === currentUser.id ? { ...user, ...updates } : user
            ));
        }
    };

    const currentMessages = selectedUser ? messages[selectedUser.id] || [] : [];

    if (loading) {
        return (
            <div className="h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
                <div className="text-center">
                    <div className="w-16 h-16 bg-gradient-to-r from-blue-500 to-indigo-600 rounded-full flex items-center justify-center mx-auto mb-4">
                        <i className="fas fa-spinner fa-spin text-white text-2xl"></i>
                    </div>
                    <p className="text-gray-600">Loading SecureChat...</p>
                </div>
            </div>
        );
    }

    if (!currentUser) {
        return <AuthScreen onLogin={handleLogin} />;
    }

    return (
        <div className="h-screen flex bg-gray-50 overflow-hidden">
            <UserList
                users={users}
                selectedUser={selectedUser}
                onSelectUser={handleSelectUser}
                currentUser={currentUser}
                searchTerm={searchTerm}
                onSearchChange={setSearchTerm}
                onProfileClick={handleProfileClick}
                onLogout={handleLogout}
                isMobileOpen={isMobileSidebarOpen}
                onMobileClose={handleMobileMenuClose}
            />
            <ChatWindow
                selectedUser={selectedUser}
                messages={currentMessages}
                onSendMessage={handleSendMessage}
                onEditMessage={handleEditMessage}
                onDeleteMessage={handleDeleteMessage}
                currentUser={currentUser}
                users={users}
                onMobileMenuOpen={handleMobileMenuOpen}
            />
            <UserProfileModal
                user={profileModal.user}
                isOpen={profileModal.isOpen}
                onClose={() => setProfileModal({ isOpen: false, user: null, isOwnProfile: false })}
                onUpdate={handleProfileUpdate}
                isOwnProfile={profileModal.isOwnProfile}
            />
        </div>
    );
};

// Render the app
ReactDOM.render(<App />, document.getElementById('root'));