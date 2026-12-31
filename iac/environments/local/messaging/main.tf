# The AWS on your computer (Floci). The same modules as everywhere, so names and rules cannot drift apart.
terraform {
  required_version = "~> 1.17"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.75"
    }
  }
}

variable "endpoint" {
  description = "Where the local AWS answers."
  type        = string
}

provider "aws" {
  region                      = "eu-central-1"
  access_key                  = "local"
  secret_key                  = "local"
  skip_credentials_validation = true
  skip_metadata_api_check     = true
  skip_requesting_account_id  = true

  endpoints {
    iam = var.endpoint
    sns = var.endpoint
    sqs = var.endpoint
    sts = var.endpoint
  }
}

module "messaging" {
  source               = "../../../modules/messaging"
  seconds_for_the_work = 5
  # The tests of the services look here for what others would hear.
  more_queues = { "garage-events-seen" = { reader = "tests", hears = { "garage" = [] } } }
}

output "settings" {
  value = { topics = module.messaging.topics, queues = module.messaging.queues }
}
