import React, { useState } from 'react';
import { Search, Plus, X, Menu, Mail, MessageSquare, Phone, Send, Facebook, Instagram, Camera } from 'lucide-react';
import './EmailSender.css';


const EmailSender = () => {
  const [mode, setMode] = useState('builder');
  const [selectedEmails, setSelectedEmails] = useState([]);
  const [emailContent, setEmailContent] = useState('');
  const [attachments, setAttachments] = useState([]);
  const [emailType, setEmailType] = useState('bcc');
  const [formData, setFormData] = useState({
    to: '',
    cc: '',
    bcc: '',
    subject: '',
  });
  
  const [emailList, setEmailList] = useState([
    'arnavpandey2002@gamil.com',
    'arnavpandey298@gmail.com',
    'arnavpandey2407@gmail.com',
  ]);
  const [newEmail, setNewEmail] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [sendResult, setSendResult] = useState(null);

  const handleReview = () => setMode('review');
  const handleEdit = () => setMode('builder');
  
  
  const handleSend = async () => {
    setIsSending(true);
    setSendResult(null);

    const emailFormData = new FormData();
    emailFormData.append('to', JSON.stringify(formData.to.split(',').map(e => e.trim()).filter(e => e !== '')));
    emailFormData.append('cc', JSON.stringify(formData.cc.split(',').map(e => e.trim()).filter(e => e !== '')));
    emailFormData.append('bcc', JSON.stringify(formData.bcc.split(',').map(e => e.trim()).filter(e => e !== '')));
    emailFormData.append('subject', formData.subject);
    emailFormData.append('body', emailContent);

    attachments.forEach((file, index) => {
      emailFormData.append(`attachment${index}`, file);
    });

    try {
      const response = await fetch('http://127.0.0.1:8080/send-email', {
        method: 'POST',
        body: emailFormData,
      });

      const result = await response.json();
      setSendResult(result);

      if (result.success) {
        setMode('builder');
        setFormData({
          to: '',
          cc: '',
          bcc: '',
          subject: '',
        });
        setEmailContent('');
        setAttachments([]);
      }
    } catch (error) {
      setSendResult({ success: false, message: 'Failed to send email: ' + error.message });
    } finally {
      setIsSending(false);
    }
  };

  const handleSelectAll = () => {
    setSelectedEmails(selectedEmails.length === emailList.length ? [] : [...emailList]);
  };

  const handleEmailSelect = (email) => {
    setSelectedEmails(prev => 
      prev.includes(email) ? prev.filter(e => e !== email) : [...prev, email]
    );
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleFileChange = (e) => {
    const files = Array.from(e.target.files);
    setAttachments(prev => [...prev, ...files]);
  };

  const removeAttachment = (index) => {
    setAttachments(prev => prev.filter((_, i) => i !== index));
  };

  const addEmailToField = (email, field) => {
    setFormData(prev => {
      const currentEmails = prev[field].split(',').map(e => e.trim()).filter(e => e !== '');
      if (!currentEmails.includes(email)) {
        const updatedEmails = [...currentEmails, email].join(', ');
        return { ...prev, [field]: updatedEmails };
      }
      return prev;
    });
  };

  const removeEmailFromField = (email, field) => {
    setFormData(prev => ({
      ...prev,
      [field]: prev[field].split(',').filter(e => e.trim() !== email).join(', ')
    }));
  };

  const addNewEmailToList = () => {
    if (newEmail && !emailList.includes(newEmail)) {
      setEmailList(prev => [...prev, newEmail]);
      setNewEmail('');
    }
  };

  const removeEmailFromList = (email) => {
    setEmailList(prev => prev.filter(e => e !== email));
    setSelectedEmails(prev => prev.filter(e => e !== email));
    ['to', 'cc', 'bcc'].forEach(field => removeEmailFromField(email, field));
  };
  
  const channels = [
    { name: 'Email', icon: Mail },
    { name: 'SMS', icon: MessageSquare },
    { name: 'WhatsApp', icon: Phone },
    { name: 'Push Notification', icon: Send },
    { name: 'Facebook', icon: Facebook },
    { name: 'Instagram', icon: Instagram },
    { name: 'Snapchat', icon: Camera },
  ];


  const BuilderMode = () => (
    <div className="email-builder">
      <div className="email-form">
        {['to', 'cc', 'bcc'].map((field) => (
          <div key={field} className="form-group">
            <label>{field.toUpperCase()}</label>
            <div className="input-wrapper">
              <textarea
                name={field}
                value={formData[field]}
                onChange={handleInputChange}
                placeholder={`Enter ${field.toUpperCase()} emails`}
                rows="2"
              />
              <button className="icon-button" onClick={() => addEmailToField(selectedEmails[0], field)} disabled={selectedEmails.length === 0}>
                <Plus size={16} />
              </button>
              <button className="icon-button"><Search size={16} /></button>
            </div>
          </div>
        ))}
        <div className="form-group">
          <label>SUBJECT</label>
          <input
            type="text"
            name="subject"
            value={formData.subject}
            onChange={handleInputChange}
            placeholder="Subject"
          />
        </div>
        
        <div className="attachments">
          <input
            type="file"
            multiple
            onChange={handleFileChange}
            style={{ display: 'none' }}
            id="file-input"
          />
          <label htmlFor="file-input" className="attachment-btn">Add Attachment</label>
          {attachments.map((file, index) => (
            <div key={index} className="attachment-item">
              <span>{file.name}</span>
              <button onClick={() => removeAttachment(index)}>Remove</button>
            </div>
          ))}
        </div>
        
        <textarea
          className="email-content"
          placeholder="Email Content"
          value={emailContent}
          onChange={(e) => setEmailContent(e.target.value)}
          rows="10"
        />
      </div>
      
      <div className="email-list">
        <div className="email-list-header">
          <button onClick={handleSelectAll}>SELECT ALL</button>
          <div className="email-type-selector">
            <label>
              <input
                type="radio"
                value="to"
                checked={emailType === 'to'}
                onChange={(e) => setEmailType(e.target.value)}
              />
              TO
            </label>
            <label>
              <input
                type="radio"
                value="cc"
                checked={emailType === 'cc'}
                onChange={(e) => setEmailType(e.target.value)}
              />
              CC
            </label>
            <label>
              <input
                type="radio"
                value="bcc"
                checked={emailType === 'bcc'}
                onChange={(e) => setEmailType(e.target.value)}
              />
              BCC
            </label>
          </div>
          <span>"Email List"</span>
        </div>
        <div className="email-list-items">
          {emailList.map((email, index) => (
            <div key={index} className="email-list-item">
              <input
                type="checkbox"
                checked={selectedEmails.includes(email)}
                onChange={() => handleEmailSelect(email)}
              />
              <span>{email}</span>
              <button className="add-btn" onClick={() => addEmailToField(email, emailType)}>+</button>
              <button className="remove-btn" onClick={() => removeEmailFromField(email, emailType)}>-</button>
              <button className="delete-btn" onClick={() => removeEmailFromList(email)}><X size={14} /></button>
            </div>
          ))}
        </div>
        <div className="add-email-form">
          <input
            type="email"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            placeholder="Enter new email"
          />
          <button onClick={addNewEmailToList}>Add Email</button>
        </div>
      </div>
    </div>
  );

  const ReviewMode = () => (
    <div className="email-review">
      {['to', 'cc', 'bcc'].map((field) => (
        <div key={field} className="review-group">
          <label>{field.toUpperCase()}</label>
          <div className="review-content">{formData[field] || 'Not specified'}</div>
        </div>
      ))}
      <div className="review-group">
        <label>SUBJECT</label>
        <div className="review-content subject">{formData.subject || 'Not specified'}</div>
      </div>
      <div className="attachments">
        {attachments.map((file, index) => (
          <div key={index} className="attachment-item">
            <span>{file.name}</span>
          </div>
        ))}
      </div>
      <div className="email-content-review">
        <div className="review-content">{emailContent}</div>
      </div>
    </div>
  );

   return (
    <div className="email-sender-container">
      <div className="sidebar">
        <button className="menu-button">
          <Menu size={24} />
        </button>
        <div className="channel-buttons">
          {channels.map((channel, index) => (
            <button key={index} className="channel-button">
              <channel.icon size={24} />
              <span>{channel.name}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="email-sender">
        <div className="breadcrumbs">
          Home / Communication / Email 
        </div>
        <h2 className="email-sender-header">
          Notie - Email Sender : {mode === 'builder' ? 'Builder' : 'Review'}
        </h2>
        
        {mode === 'builder' ? <BuilderMode /> : <ReviewMode />}
        
        <div className="email-sender-actions">
          {mode === 'builder' ? (
            <button className="review-btn" onClick={handleReview}>Review →</button>
          ) : (
            <>
              <button className="edit-btn" onClick={handleEdit}>EDIT</button>
              <button className="send-btn" onClick={handleSend} disabled={isSending}>
                {isSending ? 'SENDING...' : 'SEND'}
              </button>
            </>
          )}
        </div>
        
        {sendResult && (
          <div className={`send-result ${sendResult.success ? 'success' : 'error'}`}>
            {sendResult.message}
          </div>
        )}
        
        <div className="email-sender-footer">
          © Percient Technologies Pvt Ltd
        </div>
      </div>
    </div>
  );
};

export default EmailSender;
