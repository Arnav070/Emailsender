use actix_web::{web, App, HttpServer, HttpResponse, Error};
use actix_cors::Cors;
use actix_multipart::Multipart;
use futures::{StreamExt, TryStreamExt};
use serde::{Deserialize, Serialize};
use lettre::message::{header, Mailbox, MultiPart, SinglePart};
use lettre::transport::smtp::authentication::Credentials;
use lettre::{Message, SmtpTransport, Transport};
use lettre::transport::smtp::client::{Tls, TlsParameters};
use std::io::Write;

#[derive(Deserialize, Debug)]
struct EmailRequest {
    to: Vec<String>,
    cc: Option<Vec<String>>,
    bcc: Option<Vec<String>>,
    subject: String,
    body: String,
}

#[derive(Serialize)]
struct EmailResponse {
    success: bool,
    message: String,
}

async fn send_email(mut payload: Multipart) -> Result<HttpResponse, Error> {
    let mut email_req = EmailRequest {
        to: vec![],
        cc: None,
        bcc: None,
        subject: String::new(),
        body: String::new(),
    };
    let mut attachments = vec![];

    println!("Starting to process multipart payload");

    while let Ok(Some(mut field)) = payload.try_next().await {
        let content_disposition = field.content_disposition().clone();
        let name = content_disposition.get_name().unwrap_or("").to_string();
        let filename = content_disposition.get_filename().map(|f| f.to_string());

        println!("Processing field: {}", name);

        let mut field_data = Vec::new();
        while let Some(chunk) = field.next().await {
            field_data.write_all(&chunk?).unwrap();
        }

        match name.as_str() {
            "to" | "cc" | "bcc" => {
                let value = String::from_utf8(field_data.clone()).map_err(|e| {
                    println!("Error parsing {}: {:?}", name, e);
                    actix_web::error::ErrorBadRequest(format!("Invalid UTF-8 sequence in {}: {}", name, e))
                })?;
                println!("{} field content: {}", name, value);
                let emails: Vec<String> = serde_json::from_str(&value).map_err(|e| {
                    println!("Error parsing {} JSON: {:?}", name, e);
                    actix_web::error::ErrorBadRequest(format!("Invalid JSON in {}: {}", name, e))
                })?;
                match name.as_str() {
                    "to" => email_req.to = emails,
                    "cc" => email_req.cc = Some(emails),
                    "bcc" => email_req.bcc = Some(emails),
                    _ => {}
                }
            },
            "subject" => {
                email_req.subject = String::from_utf8(field_data.clone()).map_err(|e| {
                    println!("Error parsing subject: {:?}", e);
                    actix_web::error::ErrorBadRequest(format!("Invalid UTF-8 sequence in subject: {}", e))
                })?;
                println!("Subject: {}", email_req.subject);
            },
            "body" => {
                email_req.body = String::from_utf8(field_data.clone()).map_err(|e| {
                    println!("Error parsing body: {:?}", e);
                    actix_web::error::ErrorBadRequest(format!("Invalid UTF-8 sequence in body: {}", e))
                })?;
                println!("Body length: {} characters", email_req.body.len());
            },
            _ if name.starts_with("attachment") => {
                if let Some(filename) = filename {
                    println!("Received attachment: {} (size: {} bytes)", filename, field_data.len());
                    attachments.push((filename, field_data));
                } else {
                    println!("Received attachment without filename");
                }
            },
            _ => {
                println!("Unhandled field: {}", name);
            }
        }
    }

    println!("Finished processing payload");
    println!("Email request: {:?}", email_req);
    println!("Number of attachments: {}", attachments.len());

    // SMTP configuration
    let smtp_host = "smtp.gmail.com";
    let smtp_port = 465; // Use 465 for SSL
    let smtp_user = "arnavpandey2002@gmail.com"; // Your Gmail address
    let smtp_pass = "hrhh eqvw dthm xmbb"; // Your App Password
    let from_email = "arnavpandey2002@gmail.com"; // Your Gmail address

    println!("SMTP Configuration: {}:{}", smtp_host, smtp_port);

    // Create the email
    let mut email_builder = Message::builder()
        .from(from_email.parse().map_err(|e| {
            println!("Error parsing 'from' address: {:?}", e);
            actix_web::error::ErrorInternalServerError(format!("Invalid 'from' address: {}", e))
        })?)
        .subject(&email_req.subject);

    // Add recipients
    for to_addr in &email_req.to {
        email_builder = email_builder.to(to_addr.parse::<Mailbox>().map_err(|e| {
            println!("Error parsing 'to' address: {:?}", e);
            actix_web::error::ErrorBadRequest(format!("Invalid 'to' address: {}", e))
        })?);
    }

    if let Some(cc_addrs) = &email_req.cc {
        for cc_addr in cc_addrs {
            email_builder = email_builder.cc(cc_addr.parse::<Mailbox>().map_err(|e| {
                println!("Error parsing 'cc' address: {:?}", e);
                actix_web::error::ErrorBadRequest(format!("Invalid 'cc' address: {}", e))
            })?);
        }
    }

    if let Some(bcc_addrs) = &email_req.bcc {
        for bcc_addr in bcc_addrs {
            email_builder = email_builder.bcc(bcc_addr.parse::<Mailbox>().map_err(|e| {
                println!("Error parsing 'bcc' address: {:?}", e);
                actix_web::error::ErrorBadRequest(format!("Invalid 'bcc' address: {}", e))
            })?);
        }
    }

    // Create multipart email with attachments
    let mut multipart = MultiPart::mixed()
        .singlepart(
            SinglePart::builder()
                .header(header::ContentType::TEXT_PLAIN)
                .body(email_req.body.clone())
        );

    for (filename, content) in attachments {
        println!("Adding attachment: {}", filename);
        let attachment = SinglePart::builder()
            .header(header::ContentType::parse("application/octet-stream").unwrap())
            .header(header::ContentDisposition::attachment(&filename))
            .body(content);
        multipart = multipart.singlepart(attachment);
    }

    let email = email_builder.multipart(multipart).map_err(|e| {
        println!("Error building email: {:?}", e);
        actix_web::error::ErrorInternalServerError(format!("Failed to build email: {}", e))
    })?;

    // Credentials for SMTP authentication
    let creds = Credentials::new(smtp_user.to_string(), smtp_pass.to_string());

    // Create the mailer
    let mailer = SmtpTransport::relay(smtp_host)
        .unwrap()
        .port(smtp_port)
        .credentials(creds)
        .tls(Tls::Wrapper(TlsParameters::new(smtp_host.to_string()).unwrap()))
        .build();

    println!("Attempting to send email...");

    // Attempt to send the email
    match mailer.send(&email) {
        Ok(_) => {
            println!("Email sent successfully");
            Ok(HttpResponse::Ok().json(EmailResponse {
                success: true,
                message: "Email sent successfully".to_string(),
            }))
        },
        Err(e) => {
            println!("Failed to send email: {:?}", e);
            Ok(HttpResponse::InternalServerError().json(EmailResponse {
                success: false,
                message: format!("Could not send email: {:?}", e),
            }))
        },
    }
}

#[actix_web::main]
async fn main() -> std::io::Result<()> {
    println!("Starting server at http://127.0.0.1:8080");

    HttpServer::new(|| {
        let cors = Cors::permissive(); // Adjust as needed for production

        App::new()
            .wrap(cors)
            .route("/send-email", web::post().to(send_email))
    })
    .bind("127.0.0.1:8080")?
    .run()
    .await
}